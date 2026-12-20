package com.remon.book.controller;

import com.remon.book.dto.BookRequest;
import com.remon.book.dto.BookCursorResponse;
import com.remon.book.dto.BookResponse;
import com.remon.book.dto.BookStatusResponse;
import com.remon.book.dto.BookSummaryResponse;
import com.remon.book.dto.GenerateBookRequest;
import com.remon.book.service.BookService;
import com.remon.ratelimit.RateLimitFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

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

    @PostMapping
    public BookResponse createBook(@Valid @RequestBody BookRequest request){
        return bookService.createBook(request);
    }

    @GetMapping
    public Object getAllBooks(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Integer page,
            @RequestParam(defaultValue = "12") int size) {
        if (page != null) {
            PageRequest pageable = PageRequest.of(page, clampSize(size), Sort.by(Sort.Direction.DESC, "id"));
            return bookService.getAllBooksPageable(keyword, pageable);
        }
        return bookService.getAllBooks(keyword);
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
        if (authentication != null && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken)) {
            return "u:" + authentication.getName();
        }
        Object clientIp = request.getAttribute(RateLimitFilter.CLIENT_IP_ATTRIBUTE);
        return "ip:" + (clientIp != null ? clientIp : request.getRemoteAddr());
    }

    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public BookResponse generateBook(@Valid @RequestBody GenerateBookRequest request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return bookService.generateBook(request, email);
    }

    @GetMapping("/{id}/status")
    public BookStatusResponse getBookStatus(@PathVariable Long id) {
        return bookService.getBookStatus(id);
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
            @RequestParam(defaultValue = "latest") String sort) {
        return bookService.getBooksCursor(keyword, cursor, clampSize(size), sort);
    }

    private static int clampSize(int size) {
        return Math.max(1, Math.min(size, MAX_PAGE_SIZE));
    }

    @GetMapping("/explore")
    public List<BookSummaryResponse> getExploreBooks() {
        return bookService.getPublicBooks();
    }

    @GetMapping("/feed")
    public List<BookSummaryResponse> getFeedBooks(Authentication authentication) {
        return bookService.getFeedBooks(authentication.getName());
    }
}
