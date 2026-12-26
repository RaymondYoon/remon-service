package com.remon.share;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

import java.net.URI;
import java.time.Duration;

/**
 * 공유 미리보기 — 카카오톡·메신저의 링크 미리보기 봇은 자바스크립트를 실행하지 않아
 * 웹(SPA)의 책 주소를 열어도 책 정보를 읽지 못한다. 웹의 /book/{id} 요청 중 미리보기 봇의 것만
 * (frontend/vercel.json) 이 주소로 넘겨, 책 제목·소개·표지가 담긴 작은 HTML 을 준다.
 */
@RestController
public class ShareController {

    private static final String SITE_NAME = "Remon";
    private static final String DEFAULT_TITLE = "Remon — AI가 써 주는 짧은 소설";
    private static final String DEFAULT_DESCRIPTION = "키워드 몇 개로 나만의 짧은 소설을 만들고 읽어 보세요.";
    private static final int DESCRIPTION_LENGTH = 110;

    private final BookRepository bookRepository;
    private final String frontendBaseUrl;

    public ShareController(BookRepository bookRepository,
                           @Value("${frontend.base-url:https://remon-service.vercel.app}") String frontendBaseUrl) {
        this.bookRepository = bookRepository;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
    }

    @GetMapping(value = "/share/book/{id}", produces = "text/html;charset=UTF-8")
    public ResponseEntity<String> bookPreview(@PathVariable Long id) {
        // 비공개·미완성·없는 책은 기본 안내만 준다 (제목·내용을 흘리지 않는다)
        Book book = bookRepository.findById(id).filter(ShareController::isListed).orElse(null);
        String url = frontendBaseUrl + "/book/" + id;
        String title = book != null && hasText(book.getTitle()) ? book.getTitle() + " — " + SITE_NAME : DEFAULT_TITLE;
        String description = book != null ? describe(book) : DEFAULT_DESCRIPTION;
        String image = book != null && hasText(book.getCoverImageUrl())
                ? book.getCoverImageUrl() : frontendBaseUrl + "/logo512.png";
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/html;charset=UTF-8"))
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
                .body(html(url, title, description, image));
    }

    private static boolean isListed(Book book) {
        return book.isPublic() && !book.isReportHidden()
                && (!book.isAiGenerated() || book.getStatus() == BookStatus.DONE);
    }

    /** "작가 · 장르 — 본문 첫머리" */
    private static String describe(Book book) {
        StringBuilder sb = new StringBuilder();
        if (hasText(book.getAuthor())) sb.append(book.getAuthor());
        if (hasText(book.getGenre())) sb.append(sb.length() > 0 ? " · " : "").append(book.getGenre());
        String opening = book.getContent() == null ? "" : book.getContent().replaceAll("\\s+", " ").strip();
        if (!opening.isEmpty()) {
            if (sb.length() > 0) sb.append(" — ");
            sb.append(opening.length() <= DESCRIPTION_LENGTH
                    ? opening : opening.substring(0, DESCRIPTION_LENGTH) + "…");
        }
        return sb.length() > 0 ? sb.toString() : DEFAULT_DESCRIPTION;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    /** HTML 특수문자만 바꾼다 (UTF-8 로 내보내므로 한글·기호는 그대로 둔다) */
    private static String esc(String value) {
        return HtmlUtils.htmlEscape(value, "UTF-8");
    }

    private String html(String url, String title, String description, String image) {
        String u = esc(url);
        String t = esc(title);
        String d = esc(description);
        String i = esc(image);
        String host = URI.create(frontendBaseUrl).getHost();
        return """
                <!doctype html>
                <html lang="ko">
                <head>
                <meta charset="utf-8">
                <title>%2$s</title>
                <meta name="description" content="%3$s">
                <link rel="canonical" href="%1$s">
                <meta property="og:type" content="book">
                <meta property="og:site_name" content="Remon">
                <meta property="og:url" content="%1$s">
                <meta property="og:title" content="%2$s">
                <meta property="og:description" content="%3$s">
                <meta property="og:image" content="%4$s">
                <meta name="twitter:card" content="summary_large_image">
                <meta name="twitter:title" content="%2$s">
                <meta name="twitter:description" content="%3$s">
                <meta name="twitter:image" content="%4$s">
                </head>
                <body>
                <h1>%2$s</h1>
                <p>%3$s</p>
                <p><a href="%1$s">Remon에서 읽기</a></p>
                <script>if (location.hostname !== "%5$s") location.replace("%1$s");</script>
                </body>
                </html>
                """.formatted(u, t, d, i, esc(host == null ? "" : host));
    }
}
