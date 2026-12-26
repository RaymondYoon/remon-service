package com.remon.book.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.remon.book.dto.CoverStatusResponse;
import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.config.AsyncConfig;
import com.remon.exception.BookNotFoundException;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.lemon.service.LemonService;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 작가가 자기 책 표지를 다시 만든다 — 레몬 1개, 실패하면 돌려준다.
 * 진행 상태는 이 서버의 메모리에만 둔다 (화면 표시용 — 표지 주소 자체는 DB 가 기준).
 */
@Service
public class CoverRegenerationService {

    private static final Logger log = LoggerFactory.getLogger(CoverRegenerationService.class);

    public static final String IDLE = "IDLE";
    public static final String RUNNING = "RUNNING";
    public static final String DONE = "DONE";
    public static final String FAILED = "FAILED";

    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final LemonService lemonService;
    private final BookGenerationTask bookGenerationTask;
    private final TaskExecutor executor;

    private final Cache<Long, String> states = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(30))
            .maximumSize(1_000)
            .build();

    public CoverRegenerationService(BookRepository bookRepository, UserRepository userRepository,
                                    LemonService lemonService, BookGenerationTask bookGenerationTask,
                                    @Qualifier(AsyncConfig.BOOK_GENERATION_EXECUTOR) TaskExecutor executor) {
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
        this.lemonService = lemonService;
        this.bookGenerationTask = bookGenerationTask;
        this.executor = executor;
    }

    /** 표지 다시 만들기 요청 — 레몬을 쓰고, 커밋된 뒤 백그라운드에서 만든다 */
    @Transactional
    public void request(String email, Long bookId) {
        User user = userRepository.getByEmail(email);
        Book book = ownBook(user, bookId);
        if (book.getStatus() != BookStatus.DONE) {
            throw new IllegalStateException("완성된 책만 표지를 다시 만들 수 있습니다.");
        }
        AtomicBoolean alreadyRunning = new AtomicBoolean();
        states.asMap().compute(bookId, (id, state) -> {
            if (RUNNING.equals(state)) alreadyRunning.set(true);
            return RUNNING;
        });
        if (alreadyRunning.get()) {
            throw new IllegalStateException("이미 표지를 만들고 있어요.");
        }
        try {
            lemonService.consumeLemon(email);
        } catch (RuntimeException e) {
            states.invalidate(bookId);
            throw e;
        }
        Long userId = user.getId();
        String title = book.getTitle();
        String genre = book.getGenre();
        String content = book.getContent();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    states.invalidate(bookId);
                    return;
                }
                try {
                    executor.execute(() -> run(bookId, userId, title, genre, content));
                } catch (TaskRejectedException e) {
                    log.warn("표지 다시 만들기 작업 큐 포화로 거절 - bookId: {}", bookId);
                    fail(bookId, userId);
                }
            }
        });
    }

    @Transactional(readOnly = true)
    public CoverStatusResponse status(String email, Long bookId) {
        Book book = ownBook(userRepository.getByEmail(email), bookId);
        String state = states.getIfPresent(bookId);
        return new CoverStatusResponse(state != null ? state : IDLE, book.getCoverImageUrl());
    }

    private Book ownBook(User user, Long bookId) {
        Book book = bookRepository.findById(bookId).orElseThrow(() -> new BookNotFoundException(bookId));
        if (!user.getId().equals(book.getPublishedBy())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "내가 만든 책의 표지만 다시 만들 수 있습니다.");
        }
        return book;
    }

    void run(Long bookId, Long userId, String title, String genre, String content) {
        boolean saved = false;
        try {
            saved = bookGenerationTask.regenerateCover(bookId, title, genre, content);
        } catch (Exception e) {
            log.warn("표지 다시 만들기 실패 - bookId: {}, message: {}", bookId, e.getMessage());
        }
        if (saved) {
            states.put(bookId, DONE);
        } else {
            fail(bookId, userId);
        }
    }

    private void fail(Long bookId, Long userId) {
        states.put(bookId, FAILED);
        try {
            lemonService.refundLemon(userId);
        } catch (Exception e) {
            log.error("표지 다시 만들기 실패 후 레몬 환불 오류 - bookId: {}", bookId, e);
        }
    }
}
