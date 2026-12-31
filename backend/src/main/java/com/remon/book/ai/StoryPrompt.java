package com.remon.book.ai;

import com.remon.book.dto.GenerateBookRequest;

import java.util.List;

/**
 * 소설 생성에 필요한 입력값 묶음.
 * 비동기 작업으로 넘어가므로 요청 DTO 대신 불변 값 객체로 전달한다.
 */
public record StoryPrompt(
        List<String> keywords,
        String genre,
        List<String> tones,
        String ending,
        List<String> protagonistNames,
        List<String> protagonistTraits,
        String viewpoint,
        String synopsis,
        List<String> characters,
        /** 이어 쓰기일 때 앞 편의 제목·본문 (아니면 null) */
        String previousTitle,
        String previousContent,
        /** 문체 — PLAIN(담백한 소설, 기본) / LIVELY(톡톡 튀는 이야기) */
        String style
) {
    public static final String STYLE_PLAIN = "PLAIN";
    public static final String STYLE_LIVELY = "LIVELY";

    /** 모르는 값·빈 값은 기본(담백한 소설)으로 본다 */
    public static String normalizeStyle(String style) {
        return style != null && STYLE_LIVELY.equalsIgnoreCase(style.strip()) ? STYLE_LIVELY : STYLE_PLAIN;
    }

    public StoryPrompt {
        style             = normalizeStyle(style);
        keywords          = copyOrEmpty(keywords);
        tones             = copyOrEmpty(tones);
        protagonistNames  = copyOrEmpty(protagonistNames);
        protagonistTraits = copyOrEmpty(protagonistTraits);
        characters        = copyOrEmpty(characters);
        genre             = clean(genre);
        synopsis          = clean(synopsis);
    }

    /**
     * 사용자가 적은 값은 프롬프트에 그대로 들어간다 — 줄바꿈·제어 문자와 응답 구분자([TITLE]/[CONTENT])를 지워
     * 새 지시문 줄을 끼워 넣거나 응답 형식을 깨뜨리지 못하게 한다. (앞 편 본문은 소설이라 줄바꿈을 그대로 둔다)
     */
    static String clean(String value) {
        if (value == null) return null;
        return value.replaceAll("(?i)\\[\\s*(TITLE|CONTENT)\\s*]", " ")
                .replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", " ")
                .replaceAll("={3,}", " ")
                .replaceAll(" {2,}", " ")
                .strip();
    }

    public StoryPrompt(List<String> keywords, String genre, List<String> tones, String ending,
                       List<String> protagonistNames, List<String> protagonistTraits, String viewpoint,
                       String synopsis, List<String> characters) {
        this(keywords, genre, tones, ending, protagonistNames, protagonistTraits, viewpoint, synopsis, characters,
                null, null, null);
    }

    public StoryPrompt(List<String> keywords, String genre, List<String> tones, String ending,
                       List<String> protagonistNames, List<String> protagonistTraits, String viewpoint,
                       String synopsis, List<String> characters, String previousTitle, String previousContent) {
        this(keywords, genre, tones, ending, protagonistNames, protagonistTraits, viewpoint, synopsis, characters,
                previousTitle, previousContent, null);
    }

    /** 문체만 바꾼 프롬프트 — 이어 쓰기는 앞 편의 문체를 그대로 쓴다 */
    public StoryPrompt withStyle(String newStyle) {
        return new StoryPrompt(keywords, genre, tones, ending, protagonistNames, protagonistTraits, viewpoint,
                synopsis, characters, previousTitle, previousContent, newStyle);
    }

    public boolean isPlain() {
        return STYLE_PLAIN.equals(style);
    }

    /** 앞 편을 이어받는 프롬프트로 바꾼다 */
    public StoryPrompt withPrevious(String title, String content) {
        return new StoryPrompt(keywords, genre, tones, ending, protagonistNames, protagonistTraits, viewpoint,
                synopsis, characters, title, content, style);
    }

    /** 장르만 바꾼 프롬프트 — 이어 쓰기는 앞 편의 장르를 그대로 쓴다 */
    public StoryPrompt withGenre(String newGenre) {
        return new StoryPrompt(keywords, newGenre, tones, ending, protagonistNames, protagonistTraits, viewpoint,
                synopsis, characters, previousTitle, previousContent, style);
    }

    public boolean isSequel() {
        return previousContent != null && !previousContent.isBlank();
    }

    public static StoryPrompt from(GenerateBookRequest request) {
        return new StoryPrompt(
                request.getKeywords(),
                request.getGenre(),
                request.getTone(),
                request.getEnding(),
                request.getProtagonistNames(),
                request.getProtagonistTrait(),
                request.getViewpoint(),
                request.getSynopsis(),
                request.getCharacters(),
                null, null,
                request.getStyle()
        );
    }

    private static List<String> copyOrEmpty(List<String> list) {
        // List.copyOf 는 null 원소를 허용하지 않으므로 null 원소는 미리 제거
        return list == null ? List.of() : list.stream().filter(v -> v != null).map(StoryPrompt::clean).toList();
    }
}
