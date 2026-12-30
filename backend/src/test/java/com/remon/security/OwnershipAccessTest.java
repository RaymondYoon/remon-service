package com.remon.security;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.notification.entity.Notification;
import com.remon.notification.entity.NotificationType;
import com.remon.notification.repository.NotificationRepository;
import com.remon.review.entity.Review;
import com.remon.review.repository.ReviewRepository;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * 남의 것에 손대지 못하는지 — 주소의 id 만 바꿔 다른 사람의 비공개 책·리뷰·알림·계정에 접근하는 요청이
 * 모두 거절되는지 실제 필터·컨트롤러·DB 를 거쳐 확인한다. (새 API 를 만들면 여기에 한 줄 추가)
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class OwnershipAccessTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private BookRepository bookRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private jakarta.persistence.EntityManager entityManager;

    private User owner;
    private String intruder;       // 다른 사람의 토큰
    private Book privateBook;      // owner 의 비공개 책
    private Book publicBook;       // owner 의 공개 책
    private Review ownersReview;   // owner 가 남의 책에 쓴 리뷰
    private Book thirdBook;
    private Notification ownersNotification;

    @BeforeEach
    void setUp() {
        owner = user("owner-idor@test.com", "주인");
        User other = user("intruder-idor@test.com", "침입자");
        User third = user("third-idor@test.com", "제삼자");
        intruder = jwtTokenProvider.generateToken(other.getEmail(), "USER", 0);
        privateBook = book(owner, "비공개 책", false);
        publicBook = book(owner, "공개 책", true);
        thirdBook = book(third, "제삼자의 책", true);
        ownersReview = reviewRepository.save(Review.builder().book(thirdBook).user(owner).rating(5).content("주인의 리뷰").build());
        ownersNotification = notificationRepository.save(Notification.builder()
                .receiverId(owner.getId()).senderId(third.getId()).type(NotificationType.FOLLOW).message("알림").build());
        entityManager.flush();
    }

    private User user(String email, String nickname) {
        return userRepository.save(User.builder().email(email).password("x").provider("local")
                .nickname(nickname).role(Role.USER).build());
    }

    private Book book(User author, String title, boolean isPublic) {
        return bookRepository.save(Book.builder().title(title).author(author.getNickname()).content("본문")
                .publishedBy(author.getId()).isAiGenerated(true).status(BookStatus.DONE).isPublic(isPublic).price(0.0).build());
    }

    private int status(MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + intruder);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(body);
        return mockMvc.perform(request).andReturn().getResponse().getStatus();
    }

    @Test
    @DisplayName("추천 책에는 같은 작가의 공개 책만 나오고 비공개 책은 나오지 않는다")
    void recommendationsSkipPrivateBooks() throws Exception {
        book(owner, "공개 책 2", true);
        entityManager.flush();

        String body = mockMvc.perform(get("/api/books/" + publicBook.getId() + "/recommendations")
                        .header("Authorization", "Bearer " + intruder))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

        org.assertj.core.api.Assertions.assertThat(body).contains("공개 책 2").doesNotContain("비공개 책");
        // 로그인하지 않아도 볼 수 있다
        org.assertj.core.api.Assertions.assertThat(
                mockMvc.perform(get("/api/books/" + publicBook.getId() + "/recommendations"))
                        .andReturn().getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("다른 사람의 비공개 책은 볼 수도, 고칠 수도, 지울 수도, 딸린 기능을 쓸 수도 없다")
    void privateBookIsOffLimits() throws Exception {
        Long id = privateBook.getId();
        SoftAssertions soft = new SoftAssertions();
        soft.assertThat(status(get("/api/books/" + id), null)).as("상세").isEqualTo(404);
        soft.assertThat(status(patch("/api/books/" + id), "{\"title\":\"뺏음\"}")).as("수정").isIn(403, 404);
        soft.assertThat(status(delete("/api/books/" + id), null)).as("삭제").isIn(403, 404);
        soft.assertThat(status(post("/api/books/" + id + "/cover"), null)).as("표지 다시 만들기").isIn(403, 404);
        soft.assertThat(status(get("/api/books/" + id + "/cover/status"), null)).as("표지 상태").isIn(403, 404);
        soft.assertThat(status(get("/api/books/" + id + "/status"), null)).as("생성 상태").isIn(403, 404);
        soft.assertThat(status(get("/api/books/" + id + "/stream"), null)).as("생성 스트림").isIn(403, 404);
        soft.assertThat(status(get("/api/books/" + id + "/reviews"), null)).as("리뷰 목록").isEqualTo(404);
        soft.assertThat(status(post("/api/books/" + id + "/reviews"), "{\"rating\":5,\"content\":\"몰래\"}")).as("리뷰 쓰기").isIn(400, 403, 404);
        soft.assertThat(status(post("/api/books/" + id + "/like"), null)).as("좋아요").isEqualTo(404);
        soft.assertThat(status(get("/api/books/" + id + "/recommendations"), null)).as("추천 책").isEqualTo(404);
        soft.assertThat(status(get("/api/books/" + id + "/series/all"), null)).as("시리즈 전체").isEqualTo(404);
        soft.assertThat(status(post("/api/library"), "{\"bookId\":" + id + "}")).as("서재 담기").isIn(400, 403, 404);
        soft.assertThat(status(patch("/api/library/" + id + "/start-reading"), null)).as("읽기 시작").isIn(400, 403, 404);
        soft.assertThat(status(post("/api/reports"), "{\"targetType\":\"BOOK\",\"targetId\":" + id + ",\"reason\":\"SPAM\"}")).as("신고").isIn(400, 403, 404);
        soft.assertThat(status(post("/api/books/generate"),
                "{\"keywords\":[\"a\"],\"genre\":\"SF\",\"tone\":[\"WARM\"],\"parentBookId\":" + id + "}")).as("이어 쓰기").isEqualTo(400);
        soft.assertAll();

        entityManager.clear();
        org.assertj.core.api.Assertions.assertThat(bookRepository.findById(id)).get()
                .extracting(Book::getTitle).isEqualTo("비공개 책");
    }

    @Test
    @DisplayName("다른 사람의 공개 책·리뷰·알림·계정 정보도 주인만 바꾸거나 볼 수 있다")
    void othersThingsStayTheirs() throws Exception {
        SoftAssertions soft = new SoftAssertions();
        soft.assertThat(status(patch("/api/books/" + publicBook.getId()), "{\"title\":\"뺏음\"}")).as("남의 공개 책 수정").isEqualTo(403);
        soft.assertThat(status(delete("/api/books/" + publicBook.getId()), null)).as("남의 공개 책 삭제").isEqualTo(403);
        soft.assertThat(status(post("/api/books/" + publicBook.getId() + "/cover"), null)).as("남의 책 표지").isEqualTo(403);
        soft.assertThat(status(delete("/api/books/" + thirdBook.getId() + "/reviews/" + ownersReview.getId()), null)).as("남의 리뷰 삭제").isEqualTo(403);
        soft.assertThat(status(patch("/api/notifications/" + ownersNotification.getId() + "/read"), null)).as("남의 알림 읽음").isEqualTo(403);
        soft.assertThat(status(put("/api/books/" + thirdBook.getId() + "/reviews/" + ownersReview.getId() + "/reply"), "{\"content\":\"작가인 척\"}")).as("남의 책 리뷰에 작가 답글").isEqualTo(403);
        soft.assertThat(status(delete("/api/books/" + thirdBook.getId() + "/reviews/" + ownersReview.getId() + "/reply"), null)).as("남의 답글 삭제").isEqualTo(403);
        soft.assertThat(status(get("/api/users/" + owner.getEmail()), null)).as("남의 계정 정보(지운 API)").isIn(403, 404, 405);
        soft.assertThat(status(get("/api/users"), null)).as("전체 사용자 목록(지운 API)").isIn(403, 404, 405);
        soft.assertThat(status(get("/api/admin/stats"), null)).as("관리자 통계").isEqualTo(403);
        soft.assertThat(status(get("/api/admin/audit"), null)).as("관리자 기록").isEqualTo(403);
        soft.assertThat(status(get("/api/admin/users"), null)).as("관리자 가입자 목록").isEqualTo(403);
        soft.assertThat(status(post("/api/admin/users/" + owner.getId() + "/suspend"), null)).as("계정 정지").isEqualTo(403);
        soft.assertThat(status(delete("/api/admin/users/" + owner.getId() + "/suspend"), null)).as("정지 해제").isEqualTo(403);
        soft.assertThat(status(get("/api/admin/reports"), null)).as("관리자 신고 목록").isEqualTo(403);
        soft.assertThat(status(post("/api/admin/books/" + publicBook.getId() + "/hide"), null)).as("관리자 책 비공개").isEqualTo(403);
        soft.assertThat(status(delete("/api/admin/books/" + publicBook.getId() + "/hide"), null)).as("관리자 책 다시 공개").isEqualTo(403);
        soft.assertThat(status(get("/api/admin/books/hidden"), null)).as("관리자가 가린 책 목록").isEqualTo(403);
        soft.assertThat(status(patch("/api/admin/users/" + owner.getId() + "/nickname"), "{\"nickname\":\"뺏은이름\"}")).as("관리자 닉네임 변경").isEqualTo(403);
        soft.assertThat(status(delete("/api/admin/books/" + publicBook.getId()), null)).as("관리자 책 삭제").isEqualTo(403);
        soft.assertThat(status(delete("/api/admin/reviews/" + ownersReview.getId()), null)).as("관리자 리뷰 삭제").isEqualTo(403);
        soft.assertThat(status(post("/api/books"), "{\"title\":\"직접 등록\",\"author\":\"x\"}")).as("책 직접 등록(지운 API)").isIn(403, 404, 405);
        soft.assertThat(status(get("/actuator/metrics"), null)).as("서버 지표").isEqualTo(403);
        soft.assertAll();

        entityManager.clear();
        org.assertj.core.api.Assertions.assertThat(reviewRepository.findById(ownersReview.getId())).isPresent();
        org.assertj.core.api.Assertions.assertThat(notificationRepository.findById(ownersNotification.getId())).get()
                .extracting(Notification::isRead).isEqualTo(false);
    }

    @Test
    @DisplayName("관리자는 가입자 목록을 보고 이메일·닉네임으로 찾을 수 있다 (비밀번호는 내보내지 않는다)")
    void adminUserList() throws Exception {
        User admin = userRepository.save(User.builder().email("admin-idor@test.com").password("x").provider("local")
                .nickname("관리자").role(Role.ADMIN).build());
        String token = jwtTokenProvider.generateToken(admin.getEmail(), "ADMIN", 0);

        String all = mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        org.assertj.core.api.Assertions.assertThat(all).contains("owner-idor@test.com", "\"bookCount\":2").doesNotContain("password");

        String found = mockMvc.perform(get("/api/admin/users").param("keyword", "침입").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        org.assertj.core.api.Assertions.assertThat(found).contains("intruder-idor@test.com").doesNotContain("owner-idor@test.com");
    }

    @Test
    @DisplayName("관리자가 정지한 계정은 바로 로그아웃되고 로그인할 수 없다 — 해제하면 다시 된다. 관리자 계정은 정지할 수 없다")
    void suspension() throws Exception {
        User admin = userRepository.save(User.builder().email("admin2-idor@test.com").password("x").provider("local")
                .nickname("관리자2").role(Role.ADMIN).build());
        String adminToken = "Bearer " + jwtTokenProvider.generateToken(admin.getEmail(), "ADMIN", 0);
        User target = userRepository.save(User.builder().email("bad-idor@test.com")
                .password(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("password-1234"))
                .provider("local").nickname("문제계정").role(Role.USER).build());
        String targetToken = "Bearer " + jwtTokenProvider.generateToken(target.getEmail(), "USER", 0);
        String loginBody = "{\"email\":\"bad-idor@test.com\",\"password\":\"password-1234\"}";
        java.util.function.Supplier<Integer> me = () -> {
            try {
                return mockMvc.perform(get("/api/users/me").header("Authorization", targetToken)).andReturn().getResponse().getStatus();
            } catch (Exception e) { throw new RuntimeException(e); }
        };
        java.util.function.Supplier<Integer> login = () -> {
            try {
                return mockMvc.perform(post("/api/users/login").contentType(MediaType.APPLICATION_JSON).content(loginBody))
                        .andReturn().getResponse().getStatus();
            } catch (Exception e) { throw new RuntimeException(e); }
        };

        org.assertj.core.api.Assertions.assertThat(me.get()).isEqualTo(200);
        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(post("/api/admin/users/" + target.getId() + "/suspend")
                .header("Authorization", adminToken)).andReturn().getResponse().getStatus()).isEqualTo(204);
        org.assertj.core.api.Assertions.assertThat(me.get()).isEqualTo(401);
        org.assertj.core.api.Assertions.assertThat(login.get()).isEqualTo(403);

        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(delete("/api/admin/users/" + target.getId() + "/suspend")
                .header("Authorization", adminToken)).andReturn().getResponse().getStatus()).isEqualTo(204);
        org.assertj.core.api.Assertions.assertThat(me.get()).isEqualTo(200);
        org.assertj.core.api.Assertions.assertThat(login.get()).isEqualTo(200);

        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(post("/api/admin/users/" + admin.getId() + "/suspend")
                .header("Authorization", adminToken)).andReturn().getResponse().getStatus()).isEqualTo(400);
    }

    @Test
    @DisplayName("관리자가 비공개로 돌린 책은 작가만 볼 수 있고, 작가가 공개로 바꿔도 풀리지 않는다")
    void adminHiddenBook() throws Exception {
        User admin = userRepository.save(User.builder().email("admin3-idor@test.com").password("x").provider("local")
                .nickname("관리자3").role(Role.ADMIN).build());
        String adminToken = "Bearer " + jwtTokenProvider.generateToken(admin.getEmail(), "ADMIN", 0);
        String ownerToken = "Bearer " + jwtTokenProvider.generateToken(owner.getEmail(), "USER", 0);
        Long id = publicBook.getId();

        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(post("/api/admin/books/" + id + "/hide")
                .header("Authorization", adminToken)).andReturn().getResponse().getStatus()).isEqualTo(204);

        SoftAssertions soft = new SoftAssertions();
        soft.assertThat(status(get("/api/books/" + id), null)).as("남이 보는 상세").isEqualTo(404);
        soft.assertThat(status(post("/api/books/" + id + "/like"), null)).as("좋아요").isEqualTo(404);
        soft.assertThat(status(post("/api/library"), "{\"bookId\":" + id + "}")).as("서재 담기").isIn(400, 403, 404);
        soft.assertThat(status(post("/api/books/generate"),
                "{\"keywords\":[\"a\"],\"genre\":\"SF\",\"tone\":[\"WARM\"],\"parentBookId\":" + id + "}")).as("이어 쓰기").isEqualTo(400);
        soft.assertThat(mockMvc.perform(get("/api/books/cursor").param("size", "50")).andReturn().getResponse()
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8)).as("목록").doesNotContain("\"공개 책\"");
        String mine = mockMvc.perform(get("/api/books/" + id).header("Authorization", ownerToken))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        soft.assertThat(mine).as("작가가 보는 상세").contains("\"adminHidden\":true");
        soft.assertThat(mockMvc.perform(get("/api/books/" + id).header("Authorization", adminToken))
                .andReturn().getResponse().getStatus()).as("관리자가 보는 상세").isEqualTo(200);
        soft.assertThat(mockMvc.perform(get("/api/books/" + privateBook.getId()).header("Authorization", adminToken))
                .andReturn().getResponse().getStatus()).as("작가가 나만 보기로 둔 책도 관리자는 본다").isEqualTo(200);
        soft.assertThat(notificationRepository.findAll()).as("작가에게 알림")
                .anyMatch(n -> n.getType() == NotificationType.ADMIN_NOTICE && n.getReceiverId().equals(owner.getId()) && id.equals(n.getBookId()));
        soft.assertThat(mockMvc.perform(get("/api/books/by-author/" + owner.getId()).header("Authorization", adminToken))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8))
                .as("관리자가 보는 작가 프로필").contains("\"비공개 책\"", "\"공개 책\"");
        soft.assertThat(mockMvc.perform(get("/api/books/by-author/" + owner.getId()).header("Authorization", "Bearer " + intruder))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8))
                .as("남이 보는 작가 프로필").doesNotContain("\"비공개 책\"", "\"공개 책\"");
        soft.assertThat(mockMvc.perform(get("/api/admin/books/hidden").header("Authorization", adminToken))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8)).as("가린 책 목록").contains("공개 책");

        // 작가는 공개 설정을 바꿀 수 없다 — 나만 보기로 저장해도 그대로이고, 남에게는 계속 보이지 않는다
        String patched = mockMvc.perform(patch("/api/books/" + id).header("Authorization", ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"isPublic\":false}"))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        soft.assertThat(patched).as("작가의 공개 설정 변경은 무시").contains("\"public\":true");
        soft.assertThat(status(get("/api/books/" + id), null)).as("작가가 공개로 바꾼 뒤").isEqualTo(404);
        soft.assertAll();

        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(delete("/api/admin/books/" + id + "/hide")
                .header("Authorization", adminToken)).andReturn().getResponse().getStatus()).isEqualTo(204);
        org.assertj.core.api.Assertions.assertThat(status(get("/api/books/" + id), null)).isEqualTo(200);
        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(get("/api/books/cursor").param("size", "50")).andReturn().getResponse()
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8)).as("다시 공개한 뒤 목록").contains("\"공개 책\"");
    }

    @Test
    @DisplayName("관리자가 닉네임을 바꾸면 책의 작가 이름도 바뀌고, 이미 있는 닉네임으로는 바꿀 수 없다")
    void adminChangesNickname() throws Exception {
        User admin = userRepository.save(User.builder().email("admin4-idor@test.com").password("x").provider("local")
                .nickname("관리자4").role(Role.ADMIN).build());
        String adminToken = "Bearer " + jwtTokenProvider.generateToken(admin.getEmail(), "ADMIN", 0);
        java.util.function.Function<String, Integer> change = name -> {
            try {
                return mockMvc.perform(patch("/api/admin/users/" + owner.getId() + "/nickname").header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nickname\":\"" + name + "\"}"))
                        .andReturn().getResponse().getStatus();
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        };

        org.assertj.core.api.Assertions.assertThat(change.apply("침입자")).as("이미 있는 닉네임").isIn(400, 409);
        org.assertj.core.api.Assertions.assertThat(change.apply("")).as("빈 닉네임").isEqualTo(400);
        org.assertj.core.api.Assertions.assertThat(change.apply("새이름")).isEqualTo(204);

        entityManager.flush();
        entityManager.clear();
        org.assertj.core.api.Assertions.assertThat(userRepository.findById(owner.getId())).get()
                .extracting(User::getNickname).isEqualTo("새이름");
        org.assertj.core.api.Assertions.assertThat(bookRepository.findById(publicBook.getId())).get()
                .extracting(Book::getAuthor).isEqualTo("새이름");
        org.assertj.core.api.Assertions.assertThat(userRepository.findById(owner.getId()).get().getNicknameChangeCount()).isZero();
    }

    @Test
    @DisplayName("끊긴 토큰(로그아웃·비밀번호 변경 전 발급)과 탈퇴한 계정의 토큰은 401")
    void revokedTokens() throws Exception {
        User me = userRepository.findByEmail("intruder-idor@test.com").orElseThrow();
        org.assertj.core.api.Assertions.assertThat(status(get("/api/users/me"), null)).isEqualTo(200);

        String oldGeneration = jwtTokenProvider.generateToken(me.getEmail(), "USER", me.getTokenVersion() + 5);
        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(get("/api/users/me")
                .header("Authorization", "Bearer " + oldGeneration)).andReturn().getResponse().getStatus()).isEqualTo(401);

        String ghost = jwtTokenProvider.generateToken("nobody-idor@test.com", "ADMIN", 0);
        org.assertj.core.api.Assertions.assertThat(mockMvc.perform(get("/api/admin/stats")
                .header("Authorization", "Bearer " + ghost)).andReturn().getResponse().getStatus()).isEqualTo(401);
    }
}
