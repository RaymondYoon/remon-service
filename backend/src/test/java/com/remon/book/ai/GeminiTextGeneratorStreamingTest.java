package com.remon.book.ai;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 로컬 HTTP 서버가 Gemini 를 흉내 내어 스트리밍(SSE) 응답 처리와 일반 호출 대체를 검증한다.
 */
class GeminiTextGeneratorStreamingTest {

    private static final StoryPrompt PROMPT = new StoryPrompt(
            List.of("우주"), "SF", List.of("WARM"), "HAPPY", null, null, "3인칭", null, null);

    private HttpServer server;
    private GeminiTextGenerator generator;
    private final AtomicInteger streamCalls = new AtomicInteger();
    private final AtomicInteger plainCalls = new AtomicInteger();
    private final List<String> apiKeys = new ArrayList<>();

    private final List<String> titles = new ArrayList<>();
    private final StringBuilder streamed = new StringBuilder();
    private final AtomicInteger resets = new AtomicInteger();
    private final StoryStreamListener listener = new StoryStreamListener() {
        @Override public void onTitle(String title) { titles.add(title); }
        @Override public void onContentDelta(String delta) { streamed.append(delta); }
        @Override public void onReset() { resets.incrementAndGet(); titles.clear(); streamed.setLength(0); }
    };

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        generator = new GeminiTextGenerator(5_000);
        ReflectionTestUtils.setField(generator, "apiKey", "test-key");
        ReflectionTestUtils.setField(generator, "apiUrl",
                "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta/models/test:generateContent");
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private static String event(String text) {
        String escaped = text.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n");
        return "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"" + escaped + "\"}]}}]}\n\n";
    }

    private void respond(com.sun.net.httpserver.HttpExchange exchange, int status, String contentType, String body)
            throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", contentType);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    @Test
    @DisplayName("스트리밍 응답의 조각을 리스너로 전달하고, 전체를 모아 제목·본문으로 파싱한다")
    void 스트리밍_성공() {
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            streamCalls.incrementAndGet();
            apiKeys.add(exchange.getRequestHeaders().getFirst("x-goog-api-key"));
            assertThat(exchange.getRequestURI().getQuery()).isEqualTo("alt=sse");
            respond(exchange, 200, "text/event-stream",
                    event("[TITLE] 별의 ") + event("고양이\n[CONT") + event("ENT]\n첫 문장. ")
                            + "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"생각 중\",\"thought\":true}]}}]}\n\n"
                            + event("둘째 \"문장\".\n\n셋째 문단."));
        });
        server.start();

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(story.title()).isEqualTo("별의 고양이");
        assertThat(story.content()).isEqualTo("첫 문장. 둘째 \"문장\".\n\n셋째 문단.");
        assertThat(titles).containsExactly("별의 고양이");
        assertThat(streamed.toString()).isEqualTo(story.content());
        assertThat(apiKeys).containsExactly("test-key");
        assertThat(resets.get()).isZero();
    }

    @Test
    @DisplayName("스트리밍 호출이 실패하면 미리보기를 초기화하고 일반 호출 결과로 대체한다")
    void 스트리밍_실패_시_일반_호출() {
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            streamCalls.incrementAndGet();
            respond(exchange, 404, "application/json", "{\"error\":\"not found\"}");
        });
        server.createContext("/v1beta/models/test:generateContent", exchange -> {
            plainCalls.incrementAndGet();
            respond(exchange, 200, "application/json",
                    "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"[TITLE] 대체 제목\\n[CONTENT]\\n대체 본문.\"}]}}]}");
        });
        server.start();

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(1);
        assertThat(plainCalls.get()).isEqualTo(1);
        assertThat(resets.get()).isEqualTo(1);
        assertThat(story.title()).isEqualTo("대체 제목");
        assertThat(titles).containsExactly("대체 제목");
        assertThat(streamed.toString()).isEqualTo("대체 본문.");
    }
}
