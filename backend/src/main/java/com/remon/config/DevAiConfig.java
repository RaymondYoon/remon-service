package com.remon.config;

import com.remon.book.ai.CoverImageGenerator;
import com.remon.book.ai.GeneratedStory;
import com.remon.book.ai.StoryPrompt;
import com.remon.book.ai.StoryStreamListener;
import com.remon.book.ai.StoryTextGenerator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;

/**
 * dev 프로파일 전용 가짜 AI 생성기.
 * API 키가 없을 때만 등록되어 실제 Gemini / OpenAI 호출을 대신한다 (비용 없이 생성 흐름·화면 개발 가능).
 * 키를 환경변수로 넣으면 등록되지 않고 실제 생성기가 쓰인다.
 */
@Configuration
@Profile("dev")
public class DevAiConfig {

    private static final Logger log = LoggerFactory.getLogger(DevAiConfig.class);

    private static final int TARGET_LENGTH = 6000;
    private static final int STREAM_CHUNK = 40;

    @Bean
    @Primary
    @ConditionalOnExpression("'${gemini.api-key:}'.isBlank()")
    public StoryTextGenerator devStoryTextGenerator(@Value("${dev.ai.text-delay-ms:6000}") long delayMs) {
        log.warn("GEMINI_API_KEY 가 없어 가짜 본문 생성기를 사용합니다 (dev 프로파일).");
        return new StoryTextGenerator() {
            @Override
            public GeneratedStory generate(StoryPrompt prompt) {
                return generate(prompt, StoryStreamListener.NONE);
            }

            @Override
            public GeneratedStory generate(StoryPrompt prompt, StoryStreamListener listener) {
                sleep(delayMs / 3); // 실제 모델이 구상하는 시간 흉내
                String keywords = String.join(", ", prompt.keywords());
                String hero = prompt.protagonistNames().isEmpty() ? "주인공" : prompt.protagonistNames().get(0);
                String title = "[로컬] " + (prompt.keywords().isEmpty() ? "이름 없는 이야기" : prompt.keywords().get(0)) + "의 밤";
    
                String opening = "이 글은 로컬 개발용 가짜 생성기가 만든 본문입니다. "
                        + "키워드: " + keywords + " / 장르: " + prompt.genre() + " / 분위기: " + String.join(", ", prompt.tones())
                        + " / 결말: " + prompt.ending() + " / 시점: " + prompt.viewpoint() + ".";
                String paragraph = hero + "는 창밖을 오래 바라보았다. 비가 그친 골목에는 젖은 흙냄새가 남아 있었고, "
                        + "멀리서 누군가 문을 닫는 소리가 들렸다. \"정말 가야 해?\" 대답 대신 " + hero + "는 낡은 가방끈을 고쳐 멨다. "
                        + "손끝에 닿은 가죽은 차가웠다. 망설임은 길지 않았다! 그래도 발은 쉽게 떨어지지 않았다.";
    
                StringBuilder content = new StringBuilder(opening);
                for (int i = 1; content.length() < TARGET_LENGTH; i++) {
                    content.append("\n\n").append(i).append("번째 장면. ").append(paragraph);
                }
                // 실제 스트리밍처럼 조금씩 흘려보낸다
                String full = content.toString();
                listener.onTitle(title);
                long pause = Math.max(5, (delayMs * 2 / 3) / Math.max(1, full.length() / STREAM_CHUNK));
                for (int i = 0; i < full.length(); i += STREAM_CHUNK) {
                    listener.onContentDelta(full.substring(i, Math.min(full.length(), i + STREAM_CHUNK)));
                    sleep(pause);
                }
                return new GeneratedStory(title, full);
                }
        };
    }

    @Bean
    @Primary
    @ConditionalOnExpression("'${openai.api-key:}'.isBlank()")
    public CoverImageGenerator devCoverImageGenerator(@Value("${dev.ai.cover-delay-ms:3000}") long delayMs) {
        log.warn("OPENAI_API_KEY 가 없어 표지 생성을 건너뜁니다 — 기본 표지가 쓰입니다 (dev 프로파일).");
        return (title, genre, content) -> {
            sleep(delayMs);
            return null;
        };
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
