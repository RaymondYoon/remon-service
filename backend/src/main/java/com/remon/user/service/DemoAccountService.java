package com.remon.user.service;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.follow.entity.Follow;
import com.remon.follow.repository.FollowRepository;
import com.remon.library.entity.ReadingStatus;
import com.remon.library.entity.UserBook;
import com.remon.library.repository.UserBookRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 체험 계정 — 가입 없이 로그인한 화면(서재·피드·마이페이지)을 둘러볼 수 있게 하는, 모두가 함께 쓰는 계정.
 * 처음 쓸 때 만들고, 서재가 비어 있으면 공개 책 몇 권을 담고 그 작가들을 팔로우해 화면이 비어 보이지 않게 한다.
 * 비밀번호가 없어 일반 로그인은 되지 않는다. 무엇을 할 수 있는지는 DemoRestrictionFilter 가 정한다.
 */
@Service
public class DemoAccountService {

    static final int LIBRARY_SIZE = 6;
    static final int FOLLOW_SIZE = 5;

    private final UserRepository userRepository;
    private final BookRepository bookRepository;
    private final UserBookRepository userBookRepository;
    private final FollowRepository followRepository;
    private final boolean enabled;
    private final String demoEmail;

    public DemoAccountService(UserRepository userRepository, BookRepository bookRepository,
                              UserBookRepository userBookRepository, FollowRepository followRepository,
                              @Value("${demo.enabled:true}") boolean enabled,
                              @Value("${demo.email:demo@remon.invalid}") String demoEmail) {
        this.userRepository = userRepository;
        this.bookRepository = bookRepository;
        this.userBookRepository = userBookRepository;
        this.followRepository = followRepository;
        this.enabled = enabled;
        this.demoEmail = demoEmail;
    }

    public boolean isEnabled() {
        return enabled;
    }

    /** 체험 계정을 돌려준다 (없으면 만든다). 동시에 처음 들어와도 계정이 두 개 생기지 않게 한 번에 한 요청만 처리한다 */
    @Transactional
    public synchronized User enter() {
        if (!enabled) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "지금은 체험 계정을 쓸 수 없습니다.");
        }
        User demo = userRepository.findByEmail(demoEmail).orElseGet(() -> userRepository.save(User.builder()
                .email(demoEmail)
                .provider("demo")
                .nickname("체험 중인 독자")
                .role(Role.DEMO)
                .emailVerified(true)
                .build()));
        if (demo.getRole() != Role.DEMO) {
            // demo.email 이 실제 사용자의 주소와 겹치게 설정된 경우 — 그 계정으로 들여보내지 않는다
            throw new BusinessException(ErrorCode.NOT_FOUND, "지금은 체험 계정을 쓸 수 없습니다.");
        }
        if (demo.isSuspended()) {
            throw new BusinessException(ErrorCode.ACCOUNT_SUSPENDED, "지금은 체험 계정을 쓸 수 없습니다.");
        }
        fillIfEmpty(demo);
        return demo;
    }

    /** 서재가 비어 있으면 최근 공개 책을 담고(읽는 중·다 읽음·담아 둠 골고루) 그 작가들을 팔로우한다 */
    private void fillIfEmpty(User demo) {
        if (!userBookRepository.findByUserId(demo.getId()).isEmpty()) return;
        List<Book> books = bookRepository.findPublicBooks(BookStatus.DONE, Limit.of(LIBRARY_SIZE * 3));
        ReadingStatus[] statuses = {ReadingStatus.READING, ReadingStatus.DONE, ReadingStatus.SAVED};
        Set<Long> authorIds = new LinkedHashSet<>();
        int saved = 0;
        for (Book book : books) {
            if (book.getPublishedBy() != null) authorIds.add(book.getPublishedBy());
            if (saved >= LIBRARY_SIZE) continue;
            UserBook item = UserBook.builder().user(demo).book(book).status(statuses[saved % statuses.length]).build();
            if (item.getStatus() != ReadingStatus.SAVED) item.touchRead();
            userBookRepository.save(item);
            saved++;
        }
        authorIds.stream().limit(FOLLOW_SIZE)
                .filter(authorId -> !followRepository.existsByFollowerIdAndFollowingId(demo.getId(), authorId))
                .forEach(authorId -> userRepository.findById(authorId)
                        .ifPresent(author -> followRepository.save(Follow.builder().follower(demo).following(author).build())));
    }
}
