package com.remon.admin;

import com.remon.aiusage.AiUsageResponse;
import com.remon.aiusage.AiUsageService;
import com.remon.book.service.BookService;
import com.remon.review.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private static final Logger log = LoggerFactory.getLogger(AdminController.class);

    private final BookService bookService;
    private final ReviewService reviewService;
    private final AdminStatsService adminStatsService;
    private final AdminAuditService adminAuditService;
    private final AdminUserService adminUserService;
    private final AiUsageService aiUsageService;
    private final com.remon.aiusage.BookGenerationLogService generationLogService;
    private final com.remon.notification.service.NotificationService notificationService;

    /** 최근 만든 책 30권 — 책마다 AI 를 몇 번 불렀는지, 걸린 시간, 본문 자동 점검 결과 */
    @GetMapping("/generations")
    public List<com.remon.aiusage.BookGenerationLogResponse> getGenerations() {
        return generationLogService.recent();
    }

    /** AI 사용량 — Gemini·OpenAI 를 오늘 / 최근 7일 / 이번 달에 부른 횟수·토큰과 가장 최근 오류 */
    @GetMapping("/ai-usage")
    public AiUsageResponse getAiUsage() {
        return aiUsageService.summary();
    }

    /** 계정 정지 — 로그인을 막고 이미 로그인된 기기도 끊는다 (관리자 계정은 정지할 수 없다) */
    @PostMapping("/users/{id}/suspend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void suspendUser(@PathVariable Long id, Authentication authentication) {
        adminUserService.suspend(authentication.getName(), id);
    }

    @DeleteMapping("/users/{id}/suspend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsuspendUser(@PathVariable Long id, Authentication authentication) {
        adminUserService.unsuspend(authentication.getName(), id);
    }

    /** 닉네임 바꾸기 — 부적절한 닉네임 정리용 */
    @PatchMapping("/users/{id}/nickname")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeNickname(@PathVariable Long id,
                               @jakarta.validation.Valid @RequestBody com.remon.user.dto.NicknameRequest request,
                               Authentication authentication) {
        adminUserService.changeNickname(authentication.getName(), id, request.getNickname());
    }

    /** 책을 비공개로 돌린다 — 작가만 볼 수 있고, 작가가 공개로 바꿔도 풀리지 않는다 */
    @PostMapping("/books/{id}/hide")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void hideBook(@PathVariable Long id, Authentication authentication) {
        BookService.AdminHiddenResult result = bookService.setAdminHidden(id, true);
        adminAuditService.record(authentication.getName(), "HIDE_BOOK", "책 #" + id + " " + result.title());
        notifyAuthor(result, id, "관리자가 '" + result.title() + "'을(를) 비공개로 돌렸어요. 지금은 나만 볼 수 있어요.");
    }

    @DeleteMapping("/books/{id}/hide")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unhideBook(@PathVariable Long id, Authentication authentication) {
        BookService.AdminHiddenResult result = bookService.setAdminHidden(id, false);
        adminAuditService.record(authentication.getName(), "UNHIDE_BOOK", "책 #" + id + " " + result.title());
        notifyAuthor(result, id, "관리자가 '" + result.title() + "'의 비공개를 풀었어요.");
    }

    /** 책 작가에게 알림 — 상태가 실제로 바뀌었을 때만, 알림이 실패해도 처리는 그대로 둔다 */
    private void notifyAuthor(BookService.AdminHiddenResult result, Long bookId, String message) {
        if (!result.changed() || result.authorId() == null) return;
        try {
            notificationService.createBookNotification(result.authorId(),
                    com.remon.notification.entity.NotificationType.ADMIN_NOTICE, message, bookId);
        } catch (Exception e) {
            log.warn("관리자 비공개 알림 실패 - bookId: {}, message: {}", bookId, e.getMessage());
        }
    }

    /** 관리자가 비공개로 돌린 책 목록 */
    @GetMapping("/books/hidden")
    public List<AdminHiddenBookResponse> getHiddenBooks() {
        return bookService.getAdminHiddenBooks();
    }

    /** 가입자 목록 (최근 가입한 사람부터 200명, keyword = 이메일·닉네임) */
    @GetMapping("/users")
    public List<AdminUserResponse> getUsers(@RequestParam(required = false) String keyword) {
        return adminStatsService.getUsers(keyword);
    }

    /** 관리자가 한 일 기록 (최근 50개) */
    @GetMapping("/audit")
    public List<AdminAuditResponse> getAuditLogs() {
        return adminAuditService.recent();
    }

    /** 관리자 화면용 숫자 모음 */
    @GetMapping("/stats")
    public AdminStatsResponse getStats() {
        return adminStatsService.getStats();
    }

    @DeleteMapping("/books/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBook(@PathVariable Long id, Authentication authentication) {
        bookService.deleteBookAsAdmin(id);
        adminAuditService.record(authentication.getName(), "DELETE_BOOK", "책 #" + id);
    }

    @DeleteMapping("/reviews/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteReview(@PathVariable Long id, Authentication authentication) {
        reviewService.deleteReviewAsAdmin(id);
        adminAuditService.record(authentication.getName(), "DELETE_REVIEW", "리뷰 #" + id);
    }

    @PostMapping("/books/{id}/cover")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public CoverGenerationResponse generateCover(@PathVariable Long id, Authentication authentication) {
        bookService.generateCover(id);
        adminAuditService.record(authentication.getName(), "GENERATE_COVER", "책 #" + id);
        log.info("단일 표지 생성 요청 - bookId: {}", id);
        return new CoverGenerationResponse(1, "백그라운드로 표지 생성을 시작했습니다. 1~3분 뒤 책 상세에서 확인하세요.");
    }

    @PostMapping("/books/generate-covers")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public CoverGenerationResponse generateMissingCovers(Authentication authentication) {
        int queued = bookService.generateMissingCovers();
        adminAuditService.record(authentication.getName(), "GENERATE_COVERS", queued + "권");
        log.info("표지 일괄 생성 요청 - queued: {}", queued);
        return new CoverGenerationResponse(queued, "백그라운드로 표지 생성을 시작했습니다. Railway 로그에서 진행 상황을 확인하세요.");
    }
}
