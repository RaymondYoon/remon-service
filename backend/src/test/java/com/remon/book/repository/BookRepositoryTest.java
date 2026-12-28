package com.remon.book.repository;

import com.remon.book.entity.Book;
import org.springframework.data.domain.Limit;
import com.remon.book.entity.BookStatus;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class BookRepositoryTest {

    @Autowired private BookRepository bookRepository;
    @Autowired private EntityManager em;

    private Long doneAi, pendingAi, manual;

    private Long save(String title, String author, boolean ai, BookStatus status) {
        return bookRepository.save(Book.builder()
                .title(title).author(author).isAiGenerated(ai).status(status).build()).getId();
    }

    /** 목록에 보이는 책 (최신순) — 홈 목록과 같은 조건 */
    private List<Book> visible(String keyword) {
        return bookRepository.findBooksWithCursor(null, keyword, BookStatus.DONE, PageRequest.of(0, 200));
    }

    @BeforeEach
    void setUp() {
        doneAi    = save("우주 고양이", "레몬", true, BookStatus.DONE);
        pendingAi = save("생성 중...", "레몬", true, BookStatus.PENDING);
        manual    = save("수동 등록 책", "관리자", false, BookStatus.DONE);
    }

    @Test
    @DisplayName("목록 - 생성 중인 AI 책은 제외하고, keyword 가 null 이면 전체")
    void 목록_전체() {
        List<Book> books = visible(null);

        assertThat(books).extracting(Book::getId).containsExactlyInAnyOrder(doneAi, manual);
    }

    @Test
    @DisplayName("목록 - 제목/작가 키워드 검색 (대소문자 무시)")
    void 목록_키워드() {
        assertThat(visible("고양이"))
                .extracting(Book::getId).containsExactly(doneAi);
        assertThat(visible("관리자"))
                .extracting(Book::getId).containsExactly(manual);
    }

    @Test
    @DisplayName("목록 - 장르와 키워드(description)로도 찾는다")
    void 목록_장르_키워드() {
        Long tagged = bookRepository.save(Book.builder().title("달빛 서점").author("레몬").isAiGenerated(true)
                .status(BookStatus.DONE).genre("판타지").description("키워드: 마법사, 도서관").build()).getId();

        assertThat(visible("판타지"))
                .extracting(Book::getId).containsExactly(tagged);
        assertThat(visible("도서관"))
                .extracting(Book::getId).containsExactly(tagged);
    }

    @Test
    @DisplayName("setReportHidden - 가린 책은 목록에서 빠지고, 풀면 다시 보인다")
    void reportHidden() {
        assertThat(bookRepository.setReportHidden(doneAi, true)).isEqualTo(1);
        em.clear();
        assertThat(visible(null))
                .extracting(Book::getId).containsExactly(manual);
        assertThat(bookRepository.findPublicBooks(BookStatus.DONE, Limit.of(200))).extracting(Book::getId).doesNotContain(doneAi);
        assertThat(bookRepository.countByReportHiddenTrue()).isEqualTo(1);

        bookRepository.setReportHidden(doneAi, false);
        em.clear();
        assertThat(visible(null))
                .extracting(Book::getId).containsExactlyInAnyOrder(doneAi, manual);
    }

    @Test
    @DisplayName("정지된 계정의 책은 모든 목록에서 빠지고, 정지를 풀면 다시 보인다")
    void suspendedAuthor() {
        com.remon.user.entity.User author = com.remon.user.entity.User.builder().email("sus@test.com").password("x")
                .provider("local").nickname("정지될사람").role(com.remon.user.entity.Role.USER).build();
        em.persist(author);
        Long first = bookRepository.save(Book.builder().title("정지될 사람의 책").author("정지될사람").isAiGenerated(true)
                .status(BookStatus.DONE).publishedBy(author.getId()).build()).getId();
        Long sequel = bookRepository.save(Book.builder().title("그 책의 다음 편").author("정지될사람").isAiGenerated(true)
                .status(BookStatus.DONE).publishedBy(author.getId()).parentBookId(doneAi).build()).getId();
        em.flush();
        assertThat(visible(null)).extracting(Book::getId).contains(first, sequel);
        assertThat(bookRepository.findVisibleByAuthor(author.getId(), BookStatus.DONE, Limit.of(10)))
                .extracting(Book::getId).containsExactly(sequel, first);
        assertThat(bookRepository.findSequelsOf(List.of(doneAi, manual), BookStatus.DONE, Limit.of(10)))
                .extracting(Book::getId).containsExactly(sequel);

        author.suspend();
        em.flush();
        em.clear();
        assertThat(visible(null)).extracting(Book::getId).containsExactlyInAnyOrder(doneAi, manual);
        assertThat(bookRepository.findPublicBooks(BookStatus.DONE, Limit.of(200))).extracting(Book::getId).doesNotContain(first, sequel);
        assertThat(bookRepository.findVisibleByAuthor(author.getId(), BookStatus.DONE, Limit.of(10))).isEmpty();
        assertThat(bookRepository.findSequels(doneAi, BookStatus.DONE, Limit.of(10))).isEmpty();
        assertThat(bookRepository.findFeedBooks(List.of(author.getId()), BookStatus.DONE, Limit.of(10))).isEmpty();

        em.find(com.remon.user.entity.User.class, author.getId()).unsuspend();
        em.flush();
        em.clear();
        assertThat(visible(null)).extracting(Book::getId).contains(first, sequel);
    }

    @Test
    @DisplayName("findLikedBooks - 최근에 누른 것부터, 남의 비공개 책은 빼고 내 비공개 책은 넣는다")
    void findLikedBooks() {
        Long othersPrivate = bookRepository.save(Book.builder().title("남의 비공개").author("남").isAiGenerated(true)
                .status(BookStatus.DONE).isPublic(false).publishedBy(99L).build()).getId();
        Long minePrivate = bookRepository.save(Book.builder().title("내 비공개").author("나").isAiGenerated(true)
                .status(BookStatus.DONE).isPublic(false).publishedBy(7L).build()).getId();
        for (Long id : List.of(doneAi, othersPrivate, minePrivate, manual)) {
            em.persist(new com.remon.like.BookLike(id, 7L));
        }
        em.persist(new com.remon.like.BookLike(pendingAi, 8L));
        em.flush();

        assertThat(bookRepository.findLikedBooks(7L, BookStatus.DONE, Limit.of(200)))
                .extracting(Book::getId).containsExactly(manual, minePrivate, doneAi);
    }

    @Test
    @DisplayName("findBooksWithCursor - id 내림차순, cursor 미만만")
    void findBooksWithCursor() {
        List<Book> first = bookRepository.findBooksWithCursor(null, null, BookStatus.DONE, PageRequest.of(0, 1));
        assertThat(first).extracting(Book::getId).containsExactly(manual);

        List<Book> next = bookRepository.findBooksWithCursor(manual, null, BookStatus.DONE, PageRequest.of(0, 1));
        assertThat(next).extracting(Book::getId).containsExactly(doneAi);
    }

    @Test
    @DisplayName("saveGeneratedText - GENERATING 상태에서만 저장 (enum 리터럴 비교)")
    void saveGeneratedText_GENERATING_일때만() {
        assertThat(bookRepository.saveGeneratedText(pendingAi, "제목", "본문")).isZero();

        bookRepository.transitionStatus(pendingAi, List.of(BookStatus.PENDING), BookStatus.GENERATING);
        assertThat(bookRepository.saveGeneratedText(pendingAi, "제목", "본문")).isEqualTo(1);

        em.clear();
        assertThat(bookRepository.findById(pendingAi).orElseThrow().getContent()).isEqualTo("본문");
    }
}
