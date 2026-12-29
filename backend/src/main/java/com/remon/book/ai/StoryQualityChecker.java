package com.remon.book.ai;

import java.util.ArrayList;
import java.util.List;

/**
 * 완성된 본문이 만들 때 적어 준 조건을 지켰는지 코드로 확인한다 (AI 호출 없음).
 * 이어 쓰는 도중에는 "아직 안 나온 인물"을 다음 요청에 알려 주는 데 쓰고(StoryPrompts.withCast),
 * 다 쓴 뒤에는 남은 문제를 생성 기록에 남겨 관리자 화면에 보여 준다.
 */
public final class StoryQualityChecker {

    /** 이보다 짧으면 분량 부족으로 적는다 (프롬프트 목표는 5500~6500자) */
    static final int MIN_LENGTH = 4000;

    /** 꾸미는 말로 끝나는 낱말("마왕의", "말하는")은 인물을 가리키는 말로 보지 않는다 */
    private static final String MODIFIER_ENDINGS = "의는은한인운던된";

    private StoryQualityChecker() {}

    /** @return 문제 목록 (없으면 빈 목록) — 예: "주인공 이름이 본문에 없음: 모루" */
    public static List<String> check(StoryPrompt prompt, String content) {
        List<String> issues = new ArrayList<>();
        String text = content == null ? "" : content;
        List<String> names = missing(prompt.protagonistNames(), text);
        if (!names.isEmpty()) issues.add("주인공 이름이 본문에 없음: " + String.join(", ", names));
        List<String> cast = missing(prompt.characters(), text);
        if (!cast.isEmpty()) issues.add("빠진 조연: " + String.join(", ", cast));
        if (text.length() < MIN_LENGTH) issues.add("분량 부족: " + text.length() + "자");
        return issues;
    }

    /** people 가운데 본문에 한 번도 나오지 않은 사람 */
    static List<String> missing(List<String> people, String content) {
        List<String> missing = new ArrayList<>();
        if (people == null) return missing;
        String text = content == null ? "" : content;
        for (String person : people) {
            if (person == null || person.isBlank()) continue;
            if (!appears(person.strip(), text)) missing.add(person.strip());
        }
        return missing;
    }

    /**
     * "박사 김현우"·"말하는 앵무새 (수다쟁이)"처럼 설명이 붙은 입력도 있으므로 낱말로 나누어,
     * 인물을 가리키는 낱말(꾸미는 말 제외, 두 글자 이상)이 하나라도 본문에 있으면 나온 것으로 본다.
     * 그런 낱말이 없으면("진", "지은") 적은 그대로 찾는다. 일부러 느슨하게 본다 — 없는 문제를 있다고 하지 않기 위해.
     */
    private static boolean appears(String person, String content) {
        String plain = person.replaceAll("[(\\[（][^)\\]）]*[)\\]）]", " ");
        List<String> words = new ArrayList<>();
        for (String word : plain.split("[^\\p{L}\\p{N}]+")) {
            if (word.length() >= 2 && MODIFIER_ENDINGS.indexOf(word.charAt(word.length() - 1)) < 0) words.add(word);
        }
        if (words.isEmpty()) {
            String whole = plain.replaceAll("[^\\p{L}\\p{N}]+", " ").strip();
            return whole.isEmpty() || content.contains(whole);
        }
        return words.stream().anyMatch(content::contains);
    }
}
