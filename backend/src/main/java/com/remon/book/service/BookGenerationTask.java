package com.remon.book.service;

import com.remon.aiusage.AiCallTally;
import com.remon.aiusage.BookGenerationLogService;
import com.remon.alert.OpsAlertService;
import com.remon.book.ai.CoverImageGenerator;
import com.remon.book.ai.GeneratedStory;
import com.remon.book.ai.StoryPrompt;
import com.remon.book.ai.StoryQualityChecker;
import com.remon.book.ai.StoryTextGenerator;
import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.config.AsyncConfig;
import com.remon.notification.entity.NotificationType;
import com.remon.notification.service.NotificationService;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

@Component
public class BookGenerationTask {

    private static final Logger log = LoggerFactory.getLogger(BookGenerationTask.class);

    private final BookRepository bookRepository;
    private final StoryTextGenerator textGenerator;
    private final CoverImageGenerator coverImageGenerator;
    private final CloudinaryService cloudinaryService;
    private final NotificationService notificationService;
    private final CacheManager cacheManager;
    private final BookGenerationFailureService failureService;
    private final TaskExecutor executor;
    private final MeterRegistry meterRegistry;
    private final GenerationProgressHub progressHub;
    private final OpsAlertService opsAlertService;
    private final BookGenerationLogService generationLogService;

    public BookGenerationTask(BookRepository bookRepository, StoryTextGenerator textGenerator,
                              CoverImageGenerator coverImageGenerator, CloudinaryService cloudinaryService,
                              NotificationService notificationService, CacheManager cacheManager,
                              BookGenerationFailureService failureService,
                              @Qualifier(AsyncConfig.BOOK_GENERATION_EXECUTOR) TaskExecutor executor,
                              MeterRegistry meterRegistry, GenerationProgressHub progressHub,
                              OpsAlertService opsAlertService, BookGenerationLogService generationLogService) {
        this.bookRepository      = bookRepository;
        this.textGenerator       = textGenerator;
        this.coverImageGenerator = coverImageGenerator;
        this.cloudinaryService   = cloudinaryService;
        this.notificationService = notificationService;
        this.cacheManager        = cacheManager;
        this.failureService      = failureService;
        this.executor            = executor;
        this.meterRegistry       = meterRegistry;
        this.progressHub         = progressHub;
        this.opsAlertService     = opsAlertService;
        this.generationLogService = generationLogService;
    }

    /**
     * 책 저장 트랜잭션이 커밋된 뒤에만 생성 작업을 큐에 넣는다.
     * (커밋 전에 비동기 스레드가 시작되면 아직 보이지 않는 행을 업데이트해 상태가 꼬인다)
     * 작업 큐가 가득 차 거절되면 즉시 FAILED + 레몬 환불.
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onGenerationRequested(BookGenerationRequestedEvent event) {
        try {
            executor.execute(() -> run(event.bookId(), event.prompt()));
        } catch (TaskRejectedException e) {
            log.warn("생성 작업 큐 포화로 거절 - bookId: {}", event.bookId());
            countResult("rejected");
            failureService.failAndRefund(event.bookId());
            opsAlertService.record(OpsAlertService.Kind.GENERATION_FAILED, "책 " + event.bookId() + ": 작업 큐가 가득 참");
        }
    }

    /**
     * 상태 흐름: PENDING → GENERATING(텍스트) → GENERATING(이미지) → DONE / 실패 시 FAILED + 레몬 환불.
     * 모든 상태 변경은 조건부 UPDATE 라서, 그 사이 복구 작업이 FAILED 처리했거나 책이 삭제됐다면
     * 결과를 덮어쓰지 않고 조용히 종료한다.
     */
    public void run(Long bookId, StoryPrompt prompt) {
        if (bookRepository.transitionStatus(bookId, List.of(BookStatus.PENDING), BookStatus.GENERATING) == 0) {
            log.warn("PENDING 상태가 아니어서 생성을 건너뜀 (삭제/복구됨) - bookId: {}", bookId);
            return;
        }
        log.info("책 생성 시작 - bookId: {}, keywords: {}, genre: {}, tone: {}, ending: {}",
                bookId, prompt.keywords(), prompt.genre(), prompt.tones(), prompt.ending());
        // 이 책을 만드는 동안의 AI 호출 수·걸린 시간·본문 점검 결과를 남긴다 (관리자 화면 "최근 만든 책")
        AiCallTally tally = AiCallTally.begin();
        long startedAt = System.nanoTime();
        long textMs = 0;
        String title = null;
        int contentLength = 0;
        List<String> issues = List.of();
        try {
            Timer.Sample textTimer = Timer.start(meterRegistry);
            // 본문이 생성되는 대로 SSE 구독자에게 흘려보낸다 (GET /api/books/{id}/stream)
            GeneratedStory story = textGenerator.generate(prompt, progressHub.listenerFor(bookId));
            textTimer.stop(meterRegistry.timer("remon.book.generation.text"));
            textMs = elapsedMs(startedAt);
            title = story.title();
            String content = story.content();
            contentLength = content != null ? content.length() : 0;
            issues = StoryQualityChecker.check(prompt, content);
            if (!issues.isEmpty()) log.warn("본문 자동 점검 - bookId: {}, 문제: {}", bookId, issues);
            if (bookRepository.saveGeneratedText(bookId, title, content) == 0) {
                log.warn("텍스트 생성 후 상태가 바뀌어 결과를 버림 - bookId: {}", bookId);
                progressHub.complete(bookId, GenerationProgressHub.EVENT_FAILED);
                return;
            }
            log.info("텍스트 생성 완료 - bookId: {}, titleLength: {}, contentLength: {}",
                    bookId, title != null ? title.length() : 0, content != null ? content.length() : 0);

            progressHub.step(bookId, GenerationProgressHub.STEP_IMAGE);
            long coverStartedAt = System.nanoTime();
            boolean coverSaved = saveCoverImage(bookId, title, prompt.genre(), content);
            generationLogService.save(bookId, title, BookGenerationLogService.DONE, tally, textMs,
                    elapsedMs(coverStartedAt), contentLength, coverSaved, issues);

            // 이미지 처리 완료 후 DONE으로 변경 (그 사이 FAILED 처리됐다면 되살리지 않음)
            if (bookRepository.transitionStatus(bookId, List.of(BookStatus.GENERATING), BookStatus.DONE) == 0) {
                log.warn("DONE 전환 실패 — 이미 다른 상태로 변경됨 - bookId: {}", bookId);
                progressHub.complete(bookId, GenerationProgressHub.EVENT_FAILED);
                return;
            }
            log.info("책 생성 완료(DONE) - bookId: {}", bookId);
            countResult("success");
            progressHub.complete(bookId, GenerationProgressHub.EVENT_DONE);

            // 새 책이 추가됐으므로 평점순/조회수순 캐시 무효화
            evictSortedBookCaches();
            sendGeneratedNotification(bookId);
        } catch (Exception e) {
            log.error("책 생성 실패 - bookId: {}, message: {}", bookId, e.getMessage(), e);
            countResult("failed");
            try {
                failureService.failAndRefund(bookId);
            } catch (Exception refundError) {
                // 여기서도 실패하면 StaleGenerationRecoveryJob 이 나중에 다시 처리한다
                log.error("실패 처리/환불 중 오류 - bookId: {}", bookId, refundError);
            }
            opsAlertService.record(OpsAlertService.Kind.GENERATION_FAILED, "책 " + bookId + ": " + e.getMessage());
            generationLogService.save(bookId, title, BookGenerationLogService.FAILED, tally,
                    textMs > 0 ? textMs : elapsedMs(startedAt), 0, contentLength, false, issues);
        } finally {
            AiCallTally.end();
        }
    }

    private static long elapsedMs(long startedAtNanos) {
        return (System.nanoTime() - startedAtNanos) / 1_000_000;
    }

    /** 생성 결과 집계 — /actuator/metrics/remon.book.generation?tag=result:success 등으로 조회 */
    private void countResult(String result) {
        meterRegistry.counter("remon.book.generation", "result", result).increment();
    }

    /** @return 표지를 저장했으면 true */
    private boolean saveCoverImage(Long bookId, String title, String genre, String content) {
        Timer.Sample timer = Timer.start(meterRegistry);
        boolean saved = generateAndUploadCover(bookId, title, genre, content);
        timer.stop(meterRegistry.timer("remon.book.generation.cover", "result", saved ? "success" : "failed"));
        if (!saved) opsAlertService.record(OpsAlertService.Kind.COVER_FAILED, "책 " + bookId + " 표지");
        return saved;
    }

    private boolean generateAndUploadCover(Long bookId, String title, String genre, String content) {
        try {
            // 주인공 성별·겉모습을 본문에서 뽑아 그림 요청에 쓴다 (실패하면 본문 앞부분 그대로)
            String brief = textGenerator.describeCover(title, content);
            byte[] imageBytes = coverImageGenerator.generateCoverImage(title, genre, brief != null ? brief : content);
            if (imageBytes == null) return false;
            String coverImageUrl = cloudinaryService.uploadImage(imageBytes, "book-" + bookId);
            if (coverImageUrl != null) {
                bookRepository.updateCoverImageUrl(bookId, coverImageUrl);
                log.info("표지 저장 완료 - bookId: {}, url: {}", bookId, coverImageUrl);
                return true;
            }
        } catch (Exception e) {
            log.warn("표지 이미지 생성/업로드 실패 (책은 DONE 유지) - bookId: {}, message: {}", bookId, e.getMessage());
        }
        return false;
    }

    /**
     * 책 한 권의 표지를 (다시) 생성한다 — 관리자 API 용.
     * 같은 Cloudinary public id(book-{id})로 올리므로 기존 표지가 있으면 덮어쓴다.
     */
    @Async
    public void generateCoverAsync(Long bookId, String title, String genre, String content) {
        log.info("단일 표지 생성 시작 - bookId: {}", bookId);
        if (saveCoverImage(bookId, title, genre, content)) {
            // 정렬 목록 캐시에 이전 표지 URL 이 남지 않도록 무효화
            evictSortedBookCaches();
        } else {
            log.warn("단일 표지 생성 실패 - bookId: {}", bookId);
        }
    }

    /**
     * 표지를 다시 만들어 저장한다 (호출한 스레드에서 실행) — 작가의 "표지 다시 만들기" 용.
     * @return 새 표지를 저장했으면 true
     */
    public boolean regenerateCover(Long bookId, String title, String genre, String content) {
        boolean saved = saveCoverImage(bookId, title, genre, content);
        if (saved) evictSortedBookCaches();
        return saved;
    }

    private void sendGeneratedNotification(Long bookId) {
        Long publisherId = bookRepository.findPublisherId(bookId).orElse(null);
        if (publisherId == null) return;
        try {
            notificationService.createBookNotification(
                    publisherId,
                    NotificationType.BOOK_GENERATED,
                    "이야기가 완성됐어요! 지금 바로 읽어보세요.",
                    bookId
            );
        } catch (Exception e) {
            log.warn("책 생성 알림 발송 실패 - bookId: {}, message: {}", bookId, e.getMessage());
        }
        Long sequelNotified = sendSequelNotification(bookId, publisherId);
        sendNewBookNotification(bookId, publisherId, sequelNotified);
    }

    /** 이 작가를 팔로우하는 사람들에게 새 책을 알린다 (공개된 책만) */
    private void sendNewBookNotification(Long bookId, Long publisherId, Long alreadyNotified) {
        try {
            Book book = bookRepository.findById(bookId).orElse(null);
            if (book == null || !book.isPublic() || book.getStatus() != BookStatus.DONE) return;
            notificationService.notifyFollowersOfNewBook(publisherId, book.getAuthor(), book.getTitle(), bookId, alreadyNotified);
        } catch (Exception e) {
            log.warn("새 책 알림 발송 실패 - bookId: {}, message: {}", bookId, e.getMessage());
        }
    }

    /** 다른 사람이 내 책을 이어 썼다면 앞 편 작가에게 알린다. @return 알림을 받은 사람 (없으면 null) */
    private Long sendSequelNotification(Long bookId, Long writerId) {
        try {
            Book book = bookRepository.findById(bookId).orElse(null);
            if (book == null || book.getParentBookId() == null) return null;
            Book parent = bookRepository.findById(book.getParentBookId()).orElse(null);
            if (parent == null || parent.getPublishedBy() == null || parent.getPublishedBy().equals(writerId)) return null;
            notificationService.createBookNotification(
                    parent.getPublishedBy(),
                    NotificationType.SEQUEL,
                    book.getAuthor() + "님이 '" + parent.getTitle() + "'의 다음 이야기를 썼어요.",
                    bookId
            );
            return parent.getPublishedBy();
        } catch (Exception e) {
            log.warn("이어 쓰기 알림 발송 실패 - bookId: {}, message: {}", bookId, e.getMessage());
            return null;
        }
    }

    private void evictSortedBookCaches() {
        Cache rating = cacheManager.getCache("books-rating");
        Cache views  = cacheManager.getCache("books-views");
        if (rating != null) rating.clear();
        if (views  != null) views.clear();
        log.info("books-rating / books-views 캐시 무효화 완료");
    }

    @Async
    public void generateMissingCoversAsync() {
        List<Book> books = bookRepository.findByStatusAndNoCover(BookStatus.DONE);
        log.info("표지 일괄 생성 시작 - 대상 책 수: {}", books.size());
        int success = 0;
        for (Book book : books) {
            if (saveCoverImage(book.getId(), book.getTitle(), book.getGenre(), book.getContent())) {
                success++;
            }
        }
        if (success > 0) {
            evictSortedBookCaches();
        }
        log.info("표지 일괄 생성 완료 - total: {}, success: {}, failed: {}",
                books.size(), success, books.size() - success);
    }
}
