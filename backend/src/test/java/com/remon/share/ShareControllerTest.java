package com.remon.share;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ShareControllerTest {

    private final BookRepository bookRepository = mock(BookRepository.class);
    private final ShareController controller = new ShareController(bookRepository, "https://remon.example/");

    @Test
    @DisplayName("공개된 책은 제목·표지·웹 주소가 미리보기 태그에 들어간다 (HTML 은 이스케이프)")
    void publicBookPreview() {
        when(bookRepository.findById(5L)).thenReturn(Optional.of(Book.builder()
                .id(5L).title("<b>달</b> \"아래\"").author("작가").genre("SF").content("첫 문장.\n둘째 문장.")
                .coverImageUrl("https://cdn.example/c.png").isAiGenerated(true).status(BookStatus.DONE).build()));

        String html = controller.bookPreview(5L).getBody();

        assertThat(html).contains("og:title\" content=\"&lt;b&gt;달&lt;/b&gt; &quot;아래&quot; — Remon\"");
        assertThat(html).doesNotContain("<b>달</b>");
        assertThat(html).contains("og:image\" content=\"https://cdn.example/c.png\"");
        assertThat(html).contains("og:url\" content=\"https://remon.example/book/5\"");
        assertThat(html).contains("작가 · SF — 첫 문장. 둘째 문장.");
    }

    @Test
    @DisplayName("비공개·없는 책은 제목을 흘리지 않고 기본 안내만 준다")
    void hiddenBookGetsDefaultPreview() {
        when(bookRepository.findById(6L)).thenReturn(Optional.of(Book.builder()
                .id(6L).title("비밀 일기").content("비밀").isPublic(false).status(BookStatus.DONE).build()));
        when(bookRepository.findById(7L)).thenReturn(Optional.empty());

        assertThat(controller.bookPreview(6L).getBody()).doesNotContain("비밀").contains("logo512.png");
        assertThat(controller.bookPreview(7L).getBody()).contains("Remon — AI가 써 주는 짧은 소설");
    }
}
