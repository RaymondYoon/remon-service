package com.remon.trending;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.config.BusinessTime;
import com.remon.library.entity.ReadingStatus;
import com.remon.library.entity.UserBook;
import com.remon.library.repository.UserBookRepository;
import com.remon.like.BookLike;
import com.remon.like.BookLikeRepository;
import com.remon.security.JwtTokenProvider;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** 이번 주 인기 책 순위와 내 책의 완독률 — 실제 쿼리로 확인 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class TrendingBooksTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private BookRepository bookRepository;
    @Autowired private BookLikeRepository bookLikeRepository;
    @Autowired private BookDailyViewRepository dailyViewRepository;
    @Autowired private UserBookRepository userBookRepository;
    @Autowired private BusinessTime businessTime;
    @Autowired private jakarta.persistence.EntityManager entityManager;

    private User author;
    private User fan;
    private User otherFan;

    @BeforeEach
    void setUp() {
        author = user("trend-author@test.com", "작가");
        fan = user("trend-fan@test.com", "독자");
        otherFan = user("trend-fan2@test.com", "독자2");
    }

    private User user(String email, String nickname) {
        return userRepository.save(User.builder().email(email).password("x").provider("local")
                .nickname(nickname).role(Role.USER).build());
    }

    private Book book(String title, boolean isPublic) {
        return bookRepository.save(Book.builder().title(title).author("작가").content("본문")
                .publishedBy(author.getId()).isAiGenerated(true).status(BookStatus.DONE).isPublic(isPublic).price(0.0).build());
    }

    private void view(Book book, int daysAgo) {
        dailyViewRepository.save(new BookDailyView(book.getId(), businessTime.today().minusDays(daysAgo)));
    }

    private String json(String path, User as) throws Exception {
        var request = get(path);
        if (as != null) request.header("Authorization", "Bearer " + jwtTokenProvider.generateToken(as.getEmail(), "USER", 0));
        return mockMvc.perform(request).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    @Test
    @DisplayName("최근 7일의 조회수·좋아요 점수 순으로 나오고, 비공개 책과 오래된 조회수는 빠진다")
    void trendingOrder() throws Exception {
        Book viewedOnce = book("조회 한 번", true);
        Book liked = book("좋아요 받은 책", true);
        Book hidden = book("비공개 인기 책", false);
        Book oldHit = book("지난달 인기 책", true);
        view(viewedOnce, 0);
        view(liked, 1);
        bookLikeRepository.save(new BookLike(liked.getId(), fan.getId()));
        bookLikeRepository.save(new BookLike(hidden.getId(), fan.getId()));
        bookLikeRepository.save(new BookLike(hidden.getId(), otherFan.getId()));
        view(oldHit, 8);
        entityManager.flush();

        List<String> titles = JsonPath.read(json("/api/books/trending", null), "$[*].title");

        assertThat(titles).containsSubsequence("좋아요 받은 책", "조회 한 번")
                .doesNotContain("비공개 인기 책", "지난달 인기 책");
    }

    @Test
    @DisplayName("내 책 목록에는 읽기 시작한 사람과 다 읽은 사람 수가 들어 있다 (작가 본인·담아만 둔 사람 제외)")
    void myBooksReaderCounts() throws Exception {
        Book mine = book("완독률 책", true);
        shelf(fan, mine, ReadingStatus.DONE);
        shelf(otherFan, mine, ReadingStatus.READING);
        shelf(user("trend-saver@test.com", "담기만"), mine, ReadingStatus.SAVED);
        shelf(author, mine, ReadingStatus.DONE);
        entityManager.flush();

        String body = json("/api/books/my", author);

        assertThat(JsonPath.<List<Integer>>read(body, "$[?(@.title=='완독률 책')].readerCount")).containsExactly(2);
        assertThat(JsonPath.<List<Integer>>read(body, "$[?(@.title=='완독률 책')].finishedCount")).containsExactly(1);
        // 다른 목록에는 싣지 않는다
        assertThat(JsonPath.<List<Object>>read(json("/api/books/cursor", null), "$.books[?(@.title=='완독률 책')].readerCount"))
                .containsOnlyNulls();
    }

    private void shelf(User reader, Book target, ReadingStatus status) {
        userBookRepository.save(UserBook.builder().user(reader).book(target).status(status).build());
    }
}
