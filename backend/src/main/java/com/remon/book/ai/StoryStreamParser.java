package com.remon.book.ai;

/**
 * 스트리밍으로 조각조각 도착하는 "[TITLE] 제목 [CONTENT] 본문" 형식 텍스트를 해석해
 * 제목과 본문 조각을 리스너로 전달한다.
 *
 * 조각의 경계는 임의의 위치에 올 수 있으므로(구분자 중간 포함), [CONTENT] 구분자가 완전히 도착하기 전에는
 * 아무것도 내보내지 않고 모아 두었다가, 구분자 이후부터 본문 조각을 그대로 흘려보낸다.
 */
public class StoryStreamParser {

    private static final String TITLE_MARKER = "[TITLE]";
    private static final String CONTENT_MARKER = "[CONTENT]";

    private final StoryStreamListener listener;
    private final StringBuilder raw = new StringBuilder();

    /** 본문으로 내보낸 raw 상의 위치. -1 이면 아직 [CONTENT] 를 만나지 못한 상태 */
    private int emitted = -1;
    private boolean leadingWhitespaceSkipped = false;

    public StoryStreamParser(StoryStreamListener listener) {
        this.listener = listener;
    }

    public void feed(String chunk) {
        if (chunk == null || chunk.isEmpty()) return;
        raw.append(chunk);

        if (emitted < 0) {
            int contentAt = indexOfIgnoreCase(raw, CONTENT_MARKER);
            if (contentAt < 0) return;
            listener.onTitle(extractTitle(raw.substring(0, contentAt)));
            emitted = contentAt + CONTENT_MARKER.length();
        }
        emitContent();
    }

    /** 지금까지 받은 전체 원문 (최종 파싱용) */
    public String raw() {
        return raw.toString();
    }

    private void emitContent() {
        if (!leadingWhitespaceSkipped) {
            // [CONTENT] 바로 뒤의 줄바꿈·공백은 본문이 아니다
            while (emitted < raw.length() && Character.isWhitespace(raw.charAt(emitted))) emitted++;
            if (emitted >= raw.length()) return;
            leadingWhitespaceSkipped = true;
        }
        if (emitted < raw.length()) {
            listener.onContentDelta(raw.substring(emitted));
            emitted = raw.length();
        }
    }

    private static String extractTitle(String beforeContent) {
        int titleAt = indexOfIgnoreCase(beforeContent, TITLE_MARKER);
        String title = titleAt >= 0 ? beforeContent.substring(titleAt + TITLE_MARKER.length()) : beforeContent;
        return title.strip();
    }

    private static int indexOfIgnoreCase(CharSequence text, String marker) {
        return text.toString().toUpperCase().indexOf(marker);
    }
}
