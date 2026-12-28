package com.remon.book.controller;

import com.remon.book.dto.BookCursorResponse;
import com.remon.book.dto.BookResponse;
import com.remon.book.dto.BookStatusResponse;
import com.remon.book.dto.BookSummaryResponse;
import com.remon.book.dto.GenerateBookRequest;
import com.remon.book.dto.UpdateBookRequest;
import com.remon.book.service.BookService;
import com.remon.ratelimit.RateLimitFilter;
import com.remon.security.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;

@RestController
@RequestMapping("/api/books")
public class BookController {
    // 한 번에 조회할 수 있는 최대 개수 (과도한 size 요청으로 인한 부하 방지)
    private static final int MAX_PAGE_SIZE = 50;

    private final BookService bookService;

    public BookController(BookService bookService){
        this.bookService = bookService;
    }

    @GetMapping("/my")
    public List<BookSummaryResponse> getMyBooks(Authentication authentication) {
        return bookService.getMyBooks(authentication.getName());
    }

    @GetMapping("/{id}")
    public BookResponse getBookById(@PathVariable Long id, Authentication authentication,
                                    HttpServletRequest request) {
        return bookService.getBookById(id, viewerKey(authentication, request));
    }

    /** 조회수 중복 집계 방지용 열람자 식별 값 — 로그인 사용자는 이메일, 비로그인은 클라이언트 IP */
    private static String viewerKey(Authentication authentication, HttpServletRequest request) {
        String email = CurrentUser.emailOrNull(authentication);
        if (email != null) return BookService.VIEWER_USER_PREFIX + email;
        Object clientIp = request.getAttribute(RateLimitFilter.CLIENT_IP_ATTRIBUTE);
        return "ip:" + (clientIp != null ? clientIp : request.getRemoteAddr());
    }

    /** 로그인한 사용자의 이메일 (아니면 null) — 숨긴 작가의 책을 목록에서 빼는 데 쓴다 */
    private static String viewerEmail(Authentication authentication) {
        return CurrentUser.emailOrNull(authentication);
    }

    /** 이 책을 이어 쓴 다음 편 목록 */
    @GetMapping("/{id}/sequels")
    public List<BookSummaryResponse> getSequels(@PathVariable Long id, Authentication authentication) {
        return bookService.getSequels(id, viewerEmail(authentication));
    }

    /** 이 책을 읽은 사람에게 권할 책 (최대 3권 — 같은 작가·같은 장르) */
    @GetMapping("/{id}/recommendations")
    public List<BookSummaryResponse> getRecommendations(@PathVariable Long id, Authentication authentication) {
        return bookService.getRecommendations(id, viewerEmail(authentication));
    }

    /** 시리즈 — 첫 편부터 이 책까지 이어진 순서 (이 책 포함) */
    @GetMapping("/{id}/series")
    public List<BookSummaryResponse> getSeries(@PathVariable Long id) {
        return bookService.getSeries(id);
    }

    /** 시리즈 전체 — 첫 편부터 이어 쓴 모든 편 (각 책의 episode = 몇 번째 편인지) */
    @GetMapping("/{id}/series/all")
    public List<BookSummaryResponse> getFullSeries(@PathVariable Long id, Authentication authentication) {
        return bookService.getFullSeries(id, viewerEmail(authentication));
    }

    /** 한 작가의 공개 책 (최신순) — 작가 프로필 */
    @GetMapping("/by-author/{userId}")
    public List<BookSummaryResponse> getBooksByAuthor(@PathVariable Long userId, Authentication authentication) {
        return bookService.getBooksByAuthor(userId, viewerEmail(authentication));
    }

    /** 내 책 수정 — 제목·본문·공개 여부 중 보낸 값만 바꾼다 */
    @PatchMapping("/{id}")
    public BookResponse updateMyBook(@PathVariable Long id, @Valid @RequestBody UpdateBookRequest request,
                                     Authentication authentication) {
        return bookService.updateMyBook(authentication.getName(), id, request);
    }

    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public BookResponse generateBook(@Valid @RequestBody GenerateBookRequest request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return bookService.generateBook(request, email);
    }

    @GetMapping("/{id}/status")
    public BookStatusResponse getBookStatus(@PathVariable Long id, Authentication authentication) {
        return bookService.getBookStatus(id, authentication.getName());
    }

    /**
     * 생성 진행 상황 실시간 스트림 (SSE) — 본문이 써지는 대로 조각을 보낸다.
     * 이벤트: snapshot / title / delta / reset / step / done / failed (GenerationProgressHub 참고)
     */
    @GetMapping(value = "/{id}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamGeneration(@PathVariable Long id, Authentication authentication,
                                       HttpServletResponse response) {
        // 중간 프록시가 응답을 모아서 보내지 않도록
        response.setHeader("Cache-Control", "no-cache");
        response.setHeader("X-Accel-Buffering", "no");
        return bookService.subscribeGeneration(id, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMyBook(@PathVariable Long id, Authentication authentication) {
        bookService.deleteMyBook(authentication.getName(), id);
    }

    @GetMapping("/cursor")
    public BookCursorResponse getBooksCursor(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long cursor,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "latest") String sort,
            Authentication authentication) {
        return bookService.getBooksCursor(keyword, cursor, clampSize(size), sort, viewerEmail(authentication));
    }

    private static int clampSize(int size) {
        return Math.max(1, Math.min(size, MAX_PAGE_SIZE));
    }

    /** 이번 주 인기 책 (최근 7일의 조회수·좋아요·리뷰 순, 최대 10권) */
    @GetMapping("/trending")
    public List<BookSummaryResponse> getTrendingBooks(Authentication authentication) {
        return bookService.getTrendingBooks(viewerEmail(authentication));
    }

    @GetMapping("/explore")
    public List<BookSummaryResponse> getExploreBooks(Authentication authentication) {
        return bookService.getPublicBooks(viewerEmail(authentication));
    }

    /** 내가 좋아요한 책 */
    @GetMapping("/liked")
    public List<BookSummaryResponse> getLikedBooks(Authentication authentication) {
        return bookService.getLikedBooks(authentication.getName());
    }

    @GetMapping("/feed")
    public List<BookSummaryResponse> getFeedBooks(Authentication authentication) {
        return bookService.getFeedBooks(authentication.getName());
    }
}
