package com.remon.book.service;

import com.remon.book.ai.StoryStreamListener;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

class GenerationProgressHubTest {

    private static final Long BOOK_ID = 1L;

    private final GenerationProgressHub hub = new GenerationProgressHub();

    @Test
    @DisplayName("구독자가 없어도 진행 내용을 모아 두고, 완료되면 정리한다")
    void 구독자_없이_진행() {
        StoryStreamListener listener = hub.listenerFor(BOOK_ID);
        listener.onTitle("제목");
        listener.onContentDelta("본문 ");
        listener.onContentDelta("조각");
        hub.step(BOOK_ID, GenerationProgressHub.STEP_IMAGE);

        assertThat(hub.activeCount()).isEqualTo(1);

        hub.complete(BOOK_ID, GenerationProgressHub.EVENT_DONE);

        assertThat(hub.activeCount()).isZero();
    }

    @Test
    @DisplayName("complete 는 여러 번 호출하거나 모르는 책에 호출해도 안전하다")
    void complete_멱등() {
        hub.listenerFor(BOOK_ID).onTitle("제목");

        assertThatCode(() -> {
            hub.complete(BOOK_ID, GenerationProgressHub.EVENT_FAILED);
            hub.complete(BOOK_ID, GenerationProgressHub.EVENT_FAILED);
            hub.complete(999L, GenerationProgressHub.EVENT_DONE);
        }).doesNotThrowAnyException();
        assertThat(hub.activeCount()).isZero();
    }

    @Test
    @DisplayName("연결이 끊긴 구독자가 있어도 생성 쪽 호출은 실패하지 않는다")
    void 끊긴_구독자() {
        SseEmitter emitter = hub.subscribe(BOOK_ID);
        emitter.complete(); // 클라이언트가 떠난 상황

        StoryStreamListener listener = hub.listenerFor(BOOK_ID);
        assertThatCode(() -> {
            listener.onTitle("제목");
            listener.onContentDelta("본문");
            listener.onReset();
            listener.onRevise();
            hub.heartbeat();
            hub.complete(BOOK_ID, GenerationProgressHub.EVENT_DONE);
        }).doesNotThrowAnyException();
    }
}
