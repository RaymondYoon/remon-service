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
    private final AtomicInteger revises = new AtomicInteger();
    private final List<String> streamBodies = new ArrayList<>();
    private final StoryStreamListener listener = new StoryStreamListener() {
        @Override public void onTitle(String title) { titles.add(title); }
        @Override public void onContentDelta(String delta) { streamed.append(delta); }
        @Override public void onReset() { resets.incrementAndGet(); titles.clear(); streamed.setLength(0); }
        @Override public void onRevise() { revises.incrementAndGet(); titles.clear(); streamed.setLength(0); }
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

    private static String finish(String reason) {
        return "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"\"}]},\"finishReason\":\"" + reason + "\"}]}\n\n";
    }

    /** 첫 호출은 짧은 원고, 두 번째(보강) 호출은 second 응답을 돌려주는 스트리밍 엔드포인트 */
    private void shortThenExpand(String second) {
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            int call = streamCalls.incrementAndGet();
            streamBodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            respond(exchange, 200, "text/event-stream", call == 1
                    ? event("[TITLE] 짧은 밤\n[CONTENT]\n짧은 원고.") + finish("STOP")
                    : second);
        });
        server.start();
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
    @DisplayName("호출마다 사용량을 기록한다 — 성공은 응답의 토큰 수(사고 토큰 포함), 실패는 오류와 함께")
    void 사용량_기록() {
        com.remon.aiusage.AiUsageService usage = org.mockito.Mockito.mock(com.remon.aiusage.AiUsageService.class);
        generator.setUsage(usage);
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            if (streamCalls.incrementAndGet() == 1) {
                respond(exchange, 429, "application/json", "{\"error\":{\"status\":\"RESOURCE_EXHAUSTED\"}}");
                return;
            }
            respond(exchange, 200, "text/event-stream", event("[TITLE] 별\n[CONTENT]\n본문.")
                    + "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"\"}]},\"finishReason\":\"STOP\"}],"
                    + "\"usageMetadata\":{\"promptTokenCount\":120,\"candidatesTokenCount\":30,\"thoughtsTokenCount\":50}}\n\n");
        });
        server.createContext("/v1beta/models/test:generateContent", exchange -> respond(exchange, 200, "application/json",
                "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"[TITLE] 별\\n[CONTENT]\\n본문.\"}]}}],"
                        + "\"usageMetadata\":{\"promptTokenCount\":7,\"candidatesTokenCount\":3}}"));
        server.start();

        generator.generate(PROMPT, listener);   // 스트리밍 429 → 일반 호출로 대체
        generator.generate(PROMPT, listener);   // 스트리밍 성공

        org.mockito.Mockito.verify(usage).recordFailure(org.mockito.ArgumentMatchers.eq("GEMINI"), org.mockito.ArgumentMatchers.any());
        org.mockito.Mockito.verify(usage).recordSuccess("GEMINI", 7, 3);
        org.mockito.Mockito.verify(usage).recordSuccess("GEMINI", 120, 80);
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

    @Test
    @DisplayName("본문이 최소 길이보다 짧으면 같은 이야기를 보강해 다시 쓰고, 제목은 원래 것을 유지한다")
    void 짧은_본문_보강() {
        ReflectionTestUtils.setField(generator, "minContentLength", 20);
        shortThenExpand(event("[TITLE] 바뀐 제목\n[CONTENT]\n짧은 원고를 대화와 묘사로 훨씬 길고 풍성하게 다시 쓴 본문.")
                + finish("STOP"));

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(2);
        assertThat(story.title()).isEqualTo("짧은 밤");
        assertThat(story.content()).isEqualTo("짧은 원고를 대화와 묘사로 훨씬 길고 풍성하게 다시 쓴 본문.");
        assertThat(revises.get()).isEqualTo(1);
        assertThat(streamed.toString()).isEqualTo(story.content());
        // 보강 요청에는 원래 제목과 원고가 들어간다
        assertThat(streamBodies.get(1)).contains("짧은 밤").contains("짧은 원고.");
    }

    @Test
    @DisplayName("보강 응답이 출력 한도로 잘리면(MAX_TOKENS) 원래 본문을 쓰고 화면도 원래 본문으로 되돌린다")
    void 보강_잘림_시_원본_유지() {
        ReflectionTestUtils.setField(generator, "minContentLength", 20);
        shortThenExpand(event("[TITLE] 짧은 밤\n[CONTENT]\n길게 다시 쓰다가 중간에 끊긴 본문 조각이 여기까지") + finish("MAX_TOKENS"));

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(2);
        assertThat(story.content()).isEqualTo("짧은 원고.");
        assertThat(revises.get()).isEqualTo(1);
        assertThat(resets.get()).isEqualTo(1);
        assertThat(titles).containsExactly("짧은 밤");
        assertThat(streamed.toString()).isEqualTo("짧은 원고.");
    }

    @Test
    @DisplayName("보강 결과가 원문보다 길지 않으면 원래 본문을 쓴다")
    void 보강_결과가_짧으면_원본_유지() {
        ReflectionTestUtils.setField(generator, "minContentLength", 20);
        shortThenExpand(event("[TITLE] 짧은 밤\n[CONTENT]\n짧음.") + finish("STOP"));

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(story.content()).isEqualTo("짧은 원고.");
        assertThat(streamed.toString()).isEqualTo("짧은 원고.");
    }

    @Test
    @DisplayName("본문이 최소 길이 이상이면 보강하지 않는다")
    void 충분한_본문은_보강_안함() {
        ReflectionTestUtils.setField(generator, "minContentLength", 3);
        shortThenExpand("");

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(1);
        assertThat(story.content()).isEqualTo("짧은 원고.");
        assertThat(revises.get()).isZero();
    }

    // ── 두 번에 나누어 쓰기 ────────────────────────────────────────────────

    /** 첫 호출은 전반부, 두 번째 호출은 second 응답을 돌려주는 스트리밍 엔드포인트 */
    private void firstHalfThen(int secondStatus, String second) {
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            int call = streamCalls.incrementAndGet();
            streamBodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            if (call == 1) {
                respond(exchange, 200, "text/event-stream",
                        event("[TITLE] 두 번의 밤\n[CONTENT]\n전반부 첫 문단.\n\n") + event("위기의 순간.") + finish("STOP"));
            } else {
                respond(exchange, secondStatus, "text/event-stream", second);
            }
        });
        server.start();
    }

    @Test
    @DisplayName("두 번에 나누어 쓰면 전반부 뒤에 후반부를 이어 붙이고, 화면에도 끊김 없이 전달한다")
    void 두_번에_나누어_쓰기() {
        ReflectionTestUtils.setField(generator, "parts", 2);
        firstHalfThen(200, event("\n\n후반부 반전. ") + event("결말 문장.") + finish("STOP"));

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(2);
        assertThat(story.title()).isEqualTo("두 번의 밤");
        assertThat(story.content()).isEqualTo("전반부 첫 문단.\n\n위기의 순간.\n\n후반부 반전. 결말 문장.");
        assertThat(streamed.toString()).isEqualTo(story.content());
        assertThat(titles).containsExactly("두 번의 밤");
        assertThat(resets.get()).isZero();
        // 첫 요청은 전반부만 쓰라고 지시하고, 두 번째 요청은 앞선 대화(전반부)를 포함해 후반부를 요청한다
        assertThat(streamBodies.get(0)).contains("장면 1~4만");
        assertThat(streamBodies.get(1)).contains("\"role\":\"model\"").contains("위기의 순간.").contains("장면 5~7");
    }

    @Test
    @DisplayName("후반부 응답에 [CONTENT] 표시가 붙어 와도 저장되는 본문에는 넣지 않는다")
    void 후반부_표시_제거() {
        ReflectionTestUtils.setField(generator, "parts", 2);
        firstHalfThen(200, event("[TITLE] 두 번의 밤\n[CONTENT]\n후반부 본문.") + finish("STOP"));

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(story.content()).isEqualTo("전반부 첫 문단.\n\n위기의 순간.\n\n후반부 본문.");
    }

    @Test
    @DisplayName("후반부 호출이 실패하면 미리보기를 초기화하고 한 번에 쓰는 일반 호출로 대체한다")
    void 후반부_실패_시_일반_호출() {
        ReflectionTestUtils.setField(generator, "parts", 2);
        ReflectionTestUtils.setField(generator, "partRetryDelayMs", 0L);
        server.createContext("/v1beta/models/test:generateContent", exchange -> {
            plainCalls.incrementAndGet();
            respond(exchange, 200, "application/json",
                    "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"[TITLE] 대체 제목\\n[CONTENT]\\n처음부터 끝까지 쓴 본문.\"}]}}]}");
        });
        firstHalfThen(500, "{\"error\":\"boom\"}");

        GeneratedStory story = generator.generate(PROMPT, listener);

        // 후반부는 두 번 더 시도한 뒤에 포기한다
        assertThat(streamCalls.get()).isEqualTo(4);
        assertThat(plainCalls.get()).isEqualTo(1);
        assertThat(resets.get()).isEqualTo(1);
        assertThat(story.title()).isEqualTo("대체 제목");
        assertThat(streamed.toString()).isEqualTo("처음부터 끝까지 쓴 본문.");
    }

    @Test
    @DisplayName("세 번에 나누어 쓰면 세 조각을 차례로 이어 붙이고, 뒤 요청에는 앞선 대화가 모두 들어간다")
    void 세_번에_나누어_쓰기() {
        ReflectionTestUtils.setField(generator, "parts", 3);
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            int call = streamCalls.incrementAndGet();
            streamBodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            respond(exchange, 200, "text/event-stream", switch (call) {
                case 1 -> event("[TITLE] 세 번의 밤\n[CONTENT]\n첫 부분.") + finish("STOP");
                case 2 -> event("가운데 반전.") + finish("STOP");
                default -> event("마지막 결말.") + finish("STOP");
            });
        });
        server.start();

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(3);
        assertThat(story.title()).isEqualTo("세 번의 밤");
        assertThat(story.content()).isEqualTo("첫 부분.\n\n가운데 반전.\n\n마지막 결말.");
        assertThat(streamed.toString()).isEqualTo(story.content());
        assertThat(streamBodies.get(0)).contains("장면 1~3만");
        assertThat(streamBodies.get(1)).contains("첫 부분.").contains("장면 4~5");
        assertThat(streamBodies.get(2)).contains("첫 부분.").contains("가운데 반전.").contains("장면 6~7");
    }

    @Test
    @DisplayName("결말 전 분량이 모자라면 결말 없는 장면을 더 요청한 뒤에 마지막 부분을 쓴다")
    void 분량_부족하면_장면_추가() {
        ReflectionTestUtils.setField(generator, "parts", 3);
        ReflectionTestUtils.setField(generator, "lengthBeforeEnding", 20);
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            int call = streamCalls.incrementAndGet();
            streamBodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            respond(exchange, 200, "text/event-stream", switch (call) {
                case 1 -> event("[TITLE] 긴 밤\n[CONTENT]\n첫 부분.") + finish("STOP");
                case 2 -> event("가운데.") + finish("STOP");
                case 3 -> event("더 이어 쓴 장면 하나가 여기 있다.") + finish("STOP");
                default -> event("결말.") + finish("STOP");
            });
        });
        server.start();

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(4);
        assertThat(story.content()).isEqualTo("첫 부분.\n\n가운데.\n\n더 이어 쓴 장면 하나가 여기 있다.\n\n결말.");
        assertThat(streamed.toString()).isEqualTo(story.content());
        assertThat(streamBodies.get(2)).contains("장면을 하나 더");
        assertThat(streamBodies.get(3)).contains("장면 6~7");
    }

    @Test
    @DisplayName("이어 쓰기 호출이 글을 받기 전에 실패하면(503 등) 다시 시도해 이어 붙인다")
    void 이어쓰기_실패_재시도() {
        ReflectionTestUtils.setField(generator, "parts", 2);
        ReflectionTestUtils.setField(generator, "partRetryDelayMs", 0L);
        server.createContext("/v1beta/models/test:streamGenerateContent", exchange -> {
            int call = streamCalls.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            switch (call) {
                case 1 -> respond(exchange, 200, "text/event-stream", event("[TITLE] 다시\n[CONTENT]\n전반부.") + finish("STOP"));
                case 2, 3 -> respond(exchange, 503, "application/json", "{\"error\":\"busy\"}");
                default -> respond(exchange, 200, "text/event-stream", event("후반부.") + finish("STOP"));
            }
        });
        server.start();

        GeneratedStory story = generator.generate(PROMPT, listener);

        assertThat(streamCalls.get()).isEqualTo(4);
        assertThat(resets.get()).isZero();
        assertThat(story.content()).isEqualTo("전반부.\n\n후반부.");
        assertThat(streamed.toString()).isEqualTo(story.content());
    }
}
