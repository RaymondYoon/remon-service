package com.remon.book.ai;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StoryStreamParserTest {

    /** 받은 이벤트를 기록하는 리스너 */
    private static class Recorder implements StoryStreamListener {
        final List<String> titles = new ArrayList<>();
        final StringBuilder content = new StringBuilder();
        int deltas = 0;

        @Override public void onTitle(String title) { titles.add(title); }
        @Override public void onContentDelta(String delta) { content.append(delta); deltas++; }
    }

    private final Recorder recorder = new Recorder();
    private final StoryStreamParser parser = new StoryStreamParser(recorder);

    private void feedAll(String... chunks) {
        for (String chunk : chunks) parser.feed(chunk);
    }

    @Test
    @DisplayName("한 번에 도착해도 제목과 본문을 나눠 전달한다")
    void 한_번에_도착() {
        parser.feed("[TITLE] 우주 고양이\n[CONTENT]\n첫 문장. 둘째 문장.");

        assertThat(recorder.titles).containsExactly("우주 고양이");
        assertThat(recorder.content.toString()).isEqualTo("첫 문장. 둘째 문장.");
    }

    @Test
    @DisplayName("구분자가 조각 경계에서 잘려 도착해도 제목·본문에 구분자가 섞이지 않는다")
    void 구분자가_잘려서_도착() {
        feedAll("[TI", "TLE] 우주 ", "고양이\n[CON", "TENT]", "\n\n첫 문장.", " 둘째 문장.");

        assertThat(recorder.titles).containsExactly("우주 고양이");
        assertThat(recorder.content.toString()).isEqualTo("첫 문장. 둘째 문장.");
    }

    @Test
    @DisplayName("[CONTENT] 가 오기 전에는 아무것도 내보내지 않는다")
    void 본문_구분자_전에는_침묵() {
        feedAll("[TITLE] 아직 ", "제목만 오는 중");

        assertThat(recorder.titles).isEmpty();
        assertThat(recorder.deltas).isZero();
    }

    @Test
    @DisplayName("본문은 도착한 조각 단위로 이어서 전달하고, 본문 안의 줄바꿈은 유지한다")
    void 본문_조각_전달() {
        feedAll("[TITLE] 제목 [CONTENT] ", "첫 문단.\n\n", "둘째 문단.");

        assertThat(recorder.deltas).isEqualTo(2);
        assertThat(recorder.content.toString()).isEqualTo("첫 문단.\n\n둘째 문단.");
    }

    @Test
    @DisplayName("구분자는 대소문자를 가리지 않고, 글자 하나씩 도착해도 결과가 같다")
    void 글자_단위_도착() {
        String raw = "[title] 한 글자씩\n[content]\n가나다. 라마바!";
        for (char c : raw.toCharArray()) parser.feed(String.valueOf(c));

        assertThat(recorder.titles).containsExactly("한 글자씩");
        assertThat(recorder.content.toString()).isEqualTo("가나다. 라마바!");
        assertThat(parser.raw()).isEqualTo(raw);
    }

    @Test
    @DisplayName("빈 조각과 null 은 무시한다")
    void 빈_조각() {
        feedAll("", null, "[TITLE] 제목 [CONTENT] 본문");

        assertThat(recorder.titles).containsExactly("제목");
        assertThat(recorder.content.toString()).isEqualTo("본문");
    }
}
