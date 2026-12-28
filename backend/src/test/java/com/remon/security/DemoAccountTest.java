package com.remon.security;

import com.jayway.jsonpath.JsonPath;
import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.follow.repository.FollowRepository;
import com.remon.library.repository.UserBookRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * 체험 계정 — 가입 없이 들어와 둘러볼 수는 있지만, 여럿이 함께 쓰는 계정이라 바꾸는 일은 내 서재 말고는 못 한다.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class DemoAccountTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private BookRepository bookRepository;
    @Autowired private UserBookRepository userBookRepository;
    @Autowired private FollowRepository followRepository;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private jakarta.persistence.EntityManager entityManager;

    private User author;
    private Book book;

    @BeforeEach
    void setUp() {
        author = userRepository.save(User.builder().email("demo-author@test.com").password("x").provider("local")
                .nickname("데모작가").role(Role.USER).build());
        book = bookRepository.save(Book.builder().title("체험용 공개 책").author("데모작가").content("본문")
                .publishedBy(author.getId()).isAiGenerated(true).status(BookStatus.DONE).isPublic(true).price(0.0).build());
        entityManager.flush();
    }

    /** 요청 한도(IP 기준)를 다른 테스트와 나눠 쓰지 않게 이 테스트만의 주소로 보낸다 */
    private static org.springframework.mock.web.MockHttpServletRequest fromOwnAddress(
            org.springframework.mock.web.MockHttpServletRequest request) {
        request.setRemoteAddr("10.77.0.9");
        return request;
    }

    private String enter() throws Exception {
        return mockMvc.perform(post("/api/auth/demo").with(DemoAccountTest::fromOwnAddress)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    private int status(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token).with(DemoAccountTest::fromOwnAddress);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(body);
        return mockMvc.perform(request).andReturn().getResponse().getStatus();
    }

    @Test
    @DisplayName("체험 계정으로 들어가면 액세스 토큰만 받고(리프레시 없음), 서재와 팔로우가 채워져 있다")
    void enterDemo() throws Exception {
        String json = enter();

        assertThat(JsonPath.<String>read(json, "$.role")).isEqualTo("DEMO");
        assertThat(JsonPath.<String>read(json, "$.accessToken")).isNotBlank();
        assertThat(JsonPath.<Object>read(json, "$.refreshToken")).isNull();
        Long demoId = ((Number) JsonPath.read(json, "$.id")).longValue();
        assertThat(userBookRepository.findByUserId(demoId)).extracting(ub -> ub.getBook().getId()).contains(book.getId());
        assertThat(followRepository.existsByFollowerIdAndFollowingId(demoId, author.getId())).isTrue();

        // 다시 들어와도 같은 계정이고 서재가 두 번 채워지지 않는다
        int before = userBookRepository.findByUserId(demoId).size();
        assertThat(((Number) JsonPath.read(enter(), "$.id")).longValue()).isEqualTo(demoId);
        assertThat(userBookRepository.findByUserId(demoId)).hasSize(before);
    }

    @Test
    @DisplayName("체험 계정은 볼 수 있고 내 서재는 쓸 수 있지만, 그 밖에 바꾸는 요청은 403 DEMO_RESTRICTED")
    void demoIsReadOnly() throws Exception {
        String token = JsonPath.read(enter(), "$.accessToken");
        Long id = book.getId();
        SoftAssertions soft = new SoftAssertions();
        soft.assertThat(status(token, get("/api/users/me"), null)).as("내 정보").isEqualTo(200);
        soft.assertThat(status(token, get("/api/books/my"), null)).as("내 책").isEqualTo(200);
        soft.assertThat(status(token, get("/api/books/feed"), null)).as("피드").isEqualTo(200);
        soft.assertThat(status(token, get("/api/library"), null)).as("서재").isEqualTo(200);
        soft.assertThat(status(token, patch("/api/library/" + id + "/start-reading"), null)).as("읽기 시작").isEqualTo(204);
        soft.assertThat(status(token, patch("/api/library/" + id + "/page"), "{\"page\":3}")).as("쪽 저장").isEqualTo(204);
        soft.assertThat(status(token, post("/api/books/generate"), "{\"keywords\":[\"a\"],\"genre\":\"SF\",\"tone\":[\"WARM\"]}")).as("책 만들기").isEqualTo(403);
        soft.assertThat(status(token, post("/api/books/" + id + "/reviews"), "{\"rating\":5,\"content\":\"체험 계정의 리뷰\"}")).as("리뷰").isEqualTo(403);
        soft.assertThat(status(token, put("/api/books/" + id + "/reviews/1/reply"), "{\"content\":\"x\"}")).as("답글").isEqualTo(403);
        soft.assertThat(status(token, post("/api/books/" + id + "/like"), null)).as("좋아요").isEqualTo(403);
        soft.assertThat(status(token, post("/api/follow/" + author.getId()), null)).as("팔로우").isEqualTo(403);
        soft.assertThat(status(token, delete("/api/follow/" + author.getId()), null)).as("언팔로우").isEqualTo(403);
        soft.assertThat(status(token, post("/api/blocks/" + author.getId()), null)).as("숨기기").isEqualTo(403);
        soft.assertThat(status(token, post("/api/reports"), "{\"targetType\":\"BOOK\",\"targetId\":" + id + ",\"reason\":\"SPAM\"}")).as("신고").isEqualTo(403);
        soft.assertThat(status(token, patch("/api/users/me/nickname"), "{\"nickname\":\"바꾼이름\"}")).as("닉네임").isEqualTo(403);
        soft.assertThat(status(token, patch("/api/users/me/avatar"), "{\"avatar\":\"cat\"}")).as("캐릭터").isEqualTo(403);
        soft.assertThat(status(token, delete("/api/users/me"), null)).as("탈퇴").isEqualTo(403);
        soft.assertThat(status(token, get("/api/admin/stats"), null)).as("관리자").isEqualTo(403);
        soft.assertAll();

        String body = mockMvc.perform(post("/api/books/" + id + "/like").header("Authorization", "Bearer " + token)
                        .with(DemoAccountTest::fromOwnAddress))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(JsonPath.<String>read(body, "$.code")).isEqualTo("DEMO_RESTRICTED");
    }

    @Test
    @DisplayName("체험 계정의 로그아웃은 다른 체험 사용자의 로그인을 끊지 않고, 일반 사용자는 이 제한을 받지 않는다")
    void logoutKeepsOthers() throws Exception {
        String first = JsonPath.read(enter(), "$.accessToken");
        String second = JsonPath.read(enter(), "$.accessToken");

        assertThat(status(first, post("/api/users/logout"), null)).isEqualTo(204);
        assertThat(status(second, get("/api/users/me"), null)).isEqualTo(200);
        assertThat(status(first, get("/api/users/me"), null)).isEqualTo(200);

        User reader = userRepository.save(User.builder().email("demo-reader@test.com").password("x").provider("local")
                .nickname("일반독자").role(Role.USER).build());
        String userToken = jwtTokenProvider.generateToken(reader.getEmail(), "USER", 0);
        assertThat(status(userToken, post("/api/books/" + book.getId() + "/like"), null)).isEqualTo(200);
    }
}
