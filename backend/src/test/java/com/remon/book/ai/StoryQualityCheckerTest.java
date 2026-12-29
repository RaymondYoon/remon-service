package com.remon.book.ai;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StoryQualityCheckerTest {

    private static final String LONG_ENOUGH = "가".repeat(StoryQualityChecker.MIN_LENGTH);

    private static StoryPrompt prompt(List<String> names, List<String> characters) {
        return new StoryPrompt(List.of("마왕성"), "판타지", List.of("HUMOROUS"), "HAPPY",
                names, null, "1인칭", null, characters);
    }

    @Test
    @DisplayName("주인공 이름·조연이 다 나오고 분량이 충분하면 문제 없음")
    void 문제_없음() {
        String content = LONG_ENOUGH + " \"모루, 거기 먼지 남았다.\" 앵무새가 외쳤다. 김현우는 고개를 저었다.";
        assertThat(StoryQualityChecker.check(prompt(List.of("모루"), List.of("말하는 앵무새", "박사 김현우")), content))
                .isEmpty();
    }

    @Test
    @DisplayName("본문에 없는 주인공 이름과 조연, 모자란 분량을 찾아낸다")
    void 누락과_분량() {
        String content = "나는 빗자루를 들었다. 마왕의 방은 조용했다.";
        assertThat(StoryQualityChecker.check(prompt(List.of("모루"), List.of("마왕의 앵무새", "집사 고블린 (잔소리꾼)")), content))
                .containsExactly("주인공 이름이 본문에 없음: 모루", "빠진 조연: 마왕의 앵무새, 집사 고블린 (잔소리꾼)",
                        "분량 부족: " + content.length() + "자");
    }

    @Test
    @DisplayName("설명이 붙은 조연은 인물을 가리키는 낱말 하나만 나와도 등장한 것으로 본다")
    void 느슨한_확인() {
        // "마왕의"는 꾸미는 말이라 세지 않는다 — 앵무새가 나와야 등장한 것
        assertThat(StoryQualityChecker.missing(List.of("마왕의 앵무새"), "마왕의 방")).containsExactly("마왕의 앵무새");
        assertThat(StoryQualityChecker.missing(List.of("마왕의 앵무새"), "앵무새가 울었다")).isEmpty();
        assertThat(StoryQualityChecker.missing(List.of("박사 김현우"), "현우 씨가 아니라 김현우 박사님")).isEmpty();
        // 꾸미는 말처럼 끝나는 이름·한 글자 이름은 적은 그대로 찾는다
        assertThat(StoryQualityChecker.missing(List.of("지은", "진"), "지은이 웃었다. 진은 없었다.")).isEmpty();
        assertThat(StoryQualityChecker.missing(List.of("지은"), "아무도 없었다")).containsExactly("지은");
        assertThat(StoryQualityChecker.missing(null, "글")).isEmpty();
    }

    @Test
    @DisplayName("이름·조연을 적지 않았으면 분량만 본다")
    void 입력_없음() {
        assertThat(StoryQualityChecker.check(prompt(null, null), LONG_ENOUGH)).isEmpty();
        assertThat(StoryQualityChecker.check(prompt(null, null), null)).containsExactly("분량 부족: 0자");
    }
}
