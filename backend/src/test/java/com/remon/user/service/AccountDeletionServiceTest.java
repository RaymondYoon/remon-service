package com.remon.user.service;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.follow.entity.Follow;
import com.remon.follow.repository.FollowRepository;
import com.remon.review.entity.Review;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;

/** 실제 DB 제약(외래 키)까지 포함해 탈퇴가 끝까지 되는지 확인한다 */
@SpringBootTest
@Transactional
class AccountDeletionServiceTest {

    @Autowired private AccountDeletionService accountDeletionService;
    @Autowired private UserRepository userRepository;
    @Autowired private BookRepository bookRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private FollowRepository followRepository;
    @Autowired private jakarta.persistence.EntityManager entityManager;

    private User user(String email, String nickname) {
        return userRepository.save(User.builder().email(email).password("x").provider("local")
                .nickname(nickname).role(Role.USER).build());
    }

    private Book book(User author, String title) {
        return book(author, title, null);
    }

    private Book book(User author, String title, Book parent) {
        return bookRepository.save(Book.builder().title(title).author(author.getNickname())
                .publishedBy(author.getId()).isAiGenerated(true).status(BookStatus.DONE).price(0.0)
                .parentBookId(parent == null ? null : parent.getId()).build());
    }

    @Test
    @DisplayName("리뷰·팔로우·책이 있는 계정도 탈퇴된다 — 남의 책과 계정은 그대로")
    void delete_활동이있는계정() {
        User leaver = user("leaver@test.com", "떠나는사람");
        User other = user("other@test.com", "남는사람");
        Book mine = book(leaver, "내 책");
        Book others = book(other, "남의 책");
        reviewRepository.save(Review.builder().book(others).user(leaver).rating(4).content("내가 쓴 리뷰").build());
        reviewRepository.save(Review.builder().book(mine).user(other).rating(5).content("내 책에 달린 리뷰").build());
        followRepository.save(Follow.builder().follower(leaver).following(other).build());
        followRepository.save(Follow.builder().follower(other).following(leaver).build());
        entityManager.flush();

        accountDeletionService.delete("leaver@test.com");
        entityManager.flush();
        entityManager.clear();

        assertThat(userRepository.findByEmail("leaver@test.com")).isEmpty();
        assertThat(bookRepository.findById(mine.getId())).isEmpty();
        assertThat(reviewRepository.existsByBookIdAndUserId(others.getId(), leaver.getId())).isFalse();
        assertThat(followRepository.existsByFollowerIdAndFollowingId(other.getId(), leaver.getId())).isFalse();
        assertThat(followRepository.existsByFollowerIdAndFollowingId(leaver.getId(), other.getId())).isFalse();
        assertThat(userRepository.findByEmail("other@test.com")).isPresent();
        assertThat(bookRepository.findById(others.getId())).isPresent();
    }

    @Test
    @DisplayName("다른 사람이 이어 쓴 책은 '탈퇴한 사용자' 이름으로 남고, 나머지 내 책은 지워진다")
    void delete_이어쓴책은_남긴다() {
        User leaver = user("leaver2@test.com", "떠나는사람2");
        User other = user("other2@test.com", "남는사람2");
        Book first = book(leaver, "1편");                // 내 책 → 내가 이어 씀 → 남이 이어 씀: 남는다
        Book second = book(leaver, "2편", first);         // 남이 이어 쓴 내 책: 남는다
        Book third = book(other, "3편", second);          // 남의 책
        Book tail = book(leaver, "4편", third);           // 남의 책을 내가 이어 쓴 마지막 편: 지워진다
        Book alone = book(leaver, "혼자 쓴 책");           // 이어 쓴 사람이 없는 책: 지워진다
        entityManager.flush();

        accountDeletionService.delete("leaver2@test.com");
        entityManager.flush();
        entityManager.clear();

        Book keptFirst = bookRepository.findById(first.getId()).orElseThrow();
        Book keptSecond = bookRepository.findById(second.getId()).orElseThrow();
        assertThat(keptFirst.getAuthor()).isEqualTo("탈퇴한 사용자");
        assertThat(keptFirst.getPublishedBy()).isNull();
        assertThat(keptSecond.getParentBookId()).isEqualTo(first.getId());
        assertThat(bookRepository.findById(third.getId()).orElseThrow().getParentBookId()).isEqualTo(second.getId());
        assertThat(bookRepository.findById(tail.getId())).isEmpty();
        assertThat(bookRepository.findById(alone.getId())).isEmpty();
        assertThat(userRepository.findByEmail("leaver2@test.com")).isEmpty();
    }
}
