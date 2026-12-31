package com.remon.book.ai;

import static com.remon.book.ai.StoryPrompts.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.remon.aiusage.AiUsageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Google Gemini(generateContent) 기반 소설 텍스트 생성기.
 * (이전 이름 OpenAiService — 실제로는 Gemini 를 호출하던 이름/역할 불일치를 정리)
 */
@Service
public class GeminiTextGenerator implements StoryTextGenerator {

    private static final Logger log = LoggerFactory.getLogger(GeminiTextGenerator.class);

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${gemini.api-key}")
    private String apiKey;

    @Value("${gemini.url}")
    private String apiUrl;

    /**
     * 본문 최소 길이 — 이보다 짧으면 같은 이야기를 보강해 한 번 다시 쓴다 (0 이면 보강하지 않음).
     * 프롬프트로 5500~6500자를 요구해도 모델이 3000자대에서 끝내는 경우가 많아 둔 안전장치.
     */
    @Value("${gemini.min-content-length:4500}")
    private int minContentLength;

    /**
     * 본문을 몇 번에 나누어 쓸지 (1 = 한 번에 전부, 2~3 = 장면 묶음별로 이어 쓰기).
     * gemini-3.5-flash-lite 는 "6000자"를 요구해도 응답 한 번에 2000~3000자에서 끝내는 경향이 있어,
     * 한 번의 응답이 감당하는 분량에 맞춰 이야기를 나눈다.
     */
    @Value("${gemini.parts:3}")
    private int parts;

    /** 결말을 쓰기 전에 채워야 하는 분량 — 모자라면 결말 없는 장면을 더 이어 쓰게 한다 (0 이면 추가하지 않음) */
    @Value("${gemini.length-before-ending:4000}")
    private int lengthBeforeEnding;

    /** 분량이 모자랄 때 더 요청할 수 있는 추가 장면 수 */
    private static final int MAX_EXTRA_PARTS = 2;

    /**
     * 이어 쓰기 호출이 글을 한 자도 못 받고 실패했을 때(503 과부하·요청 한도 등) 다시 시도하는 횟수와 첫 대기 시간.
     * 대기는 시도할 때마다 3배로 늘어난다 (5초 → 15초). 이미 써 둔 앞부분을 버리지 않기 위한 것.
     */
    private static final int PART_RETRIES = 2;
    private long partRetryDelayMs = 5_000;

    private static final int CONNECT_TIMEOUT_MS = 10_000;

    /** 호출 횟수·토큰 기록 (관리자 화면의 AI 사용량) — 없으면 기록하지 않는다 */
    private AiUsageService usage;

    @Autowired(required = false)
    void setUsage(AiUsageService usage) {
        this.usage = usage;
    }

    /** 응답의 usageMetadata 로 호출 한 번을 기록한다 — 출력 토큰에는 사고(thinking) 토큰도 더한다 */
    private void recordUsage(JsonNode usageMetadata) {
        if (usage == null) return;
        JsonNode meta = usageMetadata == null ? objectMapper.missingNode() : usageMetadata;
        usage.recordSuccess(AiUsageService.GEMINI, meta.path("promptTokenCount").asLong(0),
                meta.path("candidatesTokenCount").asLong(0) + meta.path("thoughtsTokenCount").asLong(0));
    }

    private void recordFailure(Exception e) {
        if (usage != null) usage.recordFailure(AiUsageService.GEMINI, e);
    }

    private JsonNode usageOf(String responseBody) {
        try {
            return objectMapper.readTree(responseBody).path("usageMetadata");
        } catch (Exception e) {
            return null;
        }
    }

    /** gemini-3.5-flash-lite 는 사고(thinking) 토큰도 출력 한도에 포함되므로 6000자 본문 + 사고 과정이 들어갈 만큼 여유를 둔다 */
    private static final int MAX_OUTPUT_TOKENS = 16_384;

    /** 표지 장면 설명은 2~3문장이지만 사고 토큰도 한도에 들어가므로 넉넉히 */
    private static final int COVER_BRIEF_MAX_TOKENS = 2_048;
    private static final int COVER_BRIEF_MAX_LENGTH = 600;

    public GeminiTextGenerator(@Value("${gemini.timeout-ms:120000}") int readTimeoutMs) {
        // 타임아웃이 없으면 응답이 멈춘 요청이 생성 스레드(최대 5개)를 영원히 점유한다
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT_MS);
        factory.setReadTimeout(readTimeoutMs);
        this.restTemplate = new RestTemplate(factory);
        this.objectMapper = new ObjectMapper();
    }

    /**
     * Gemini generateContent API 호출.
     * 프롬프트에서 [TITLE] / [CONTENT] 구분자 형식으로 응답받는다.
     *
     * @return 파싱된 제목·본문
     */
    @Override
    public GeneratedStory generate(StoryPrompt storyPrompt) {
        return expandIfShort(titled(generatePlain(storyPrompt)), storyPrompt, StoryStreamListener.NONE);
    }

    private static GeneratedStory titled(GeneratedStory story) {
        return story.title() == null || story.title().isBlank() ? new GeneratedStory(UNTITLED, story.content()) : story;
    }

    private GeneratedStory generatePlain(StoryPrompt storyPrompt) {
        List<String> keywords = storyPrompt.keywords();
        String genre = storyPrompt.genre();
        List<String> tone = storyPrompt.tones();
        String ending = storyPrompt.ending();
        List<String> protagonistNames = storyPrompt.protagonistNames();
        String prompt = buildPrompt(storyPrompt, LENGTH_SINGLE);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        Map<String, Object> body = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                ),
                "generationConfig", Map.of(
                        "maxOutputTokens", MAX_OUTPUT_TOKENS
                )
        );

        // API 키는 쿼리스트링 대신 헤더로 전달 (URL이 예외 메시지·로그에 남아도 키가 노출되지 않도록)
        headers.set("x-goog-api-key", apiKey);
        String url = apiUrl;
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);

        log.info("Gemini 요청 시작 - url: {}, keywords: {}, genre: {}, tone: {}, ending: {}, protagonistNamesProvided: {}",
                apiUrl, keywords.size(), genre, tone, ending, protagonistNames != null && !protagonistNames.isEmpty());

        int maxAttempts = 3;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                ResponseEntity<String> response = restTemplate.postForEntity(url, request, String.class);
                String responseBody = response.getBody();
                log.info("Gemini 응답 수신 - status: {}, bodyLength: {}",
                        response.getStatusCode(), responseBody != null ? responseBody.length() : 0);
                recordUsage(usageOf(responseBody));
                return parseResponse(responseBody);
            } catch (HttpServerErrorException.InternalServerError | HttpServerErrorException.ServiceUnavailable e) {
                recordFailure(e);
                log.warn("Gemini {} 오류 (attempt {}/{}) - 3초 후 재시도. responseBody: {}",
                        e.getStatusCode(), attempt, maxAttempts, e.getResponseBodyAsString());
                if (attempt == maxAttempts) {
                    throw new RuntimeException("Gemini API HTTP 오류: " + e.getStatusCode(), e);
                }
                try { Thread.sleep(3000); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
            } catch (HttpStatusCodeException e) {
                recordFailure(e);
                log.error("Gemini HTTP 오류 - status: {}, responseBody: {}",
                        e.getStatusCode(), e.getResponseBodyAsString(), e);
                throw new RuntimeException("Gemini API HTTP 오류: " + e.getStatusCode(), e);
            } catch (Exception e) {
                log.error("Gemini 호출 중 예외 발생 - message: {}", e.getMessage(), e);
                throw e;
            }
        }
        throw new RuntimeException("Gemini API 재시도 횟수 초과");
    }

    /** 표지 장면 설명 — 실패해도 표지는 본문 앞부분으로 그릴 수 있으므로 예외를 던지지 않고 null */
    @Override
    public String describeCover(String title, String content) {
        if (content == null || content.isBlank()) return null;
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("x-goog-api-key", apiKey);
            Map<String, Object> body = Map.of(
                    "contents", List.of(userTurn(StoryPrompts.coverBrief(title, content))),
                    "generationConfig", Map.of("maxOutputTokens", COVER_BRIEF_MAX_TOKENS));
            String responseBody;
            try {
                responseBody = restTemplate.postForEntity(apiUrl, new HttpEntity<>(body, headers), String.class).getBody();
            } catch (Exception e) {
                recordFailure(e);
                throw e;
            }
            recordUsage(usageOf(responseBody));
            String brief = objectMapper.readTree(responseBody)
                    .path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("").strip();
            if (brief.isEmpty()) return null;
            return brief.length() > COVER_BRIEF_MAX_LENGTH ? brief.substring(0, COVER_BRIEF_MAX_LENGTH) : brief;
        } catch (Exception e) {
            log.warn("표지 장면 설명 생성 실패 (본문 앞부분으로 대신함) - message: {}", e.getMessage());
            return null;
        }
    }

    // ── 스트리밍 생성 ──────────────────────────────────────────────────────

    /**
     * Gemini streamGenerateContent(SSE) 로 생성하며 본문 조각을 listener 로 전달한다.
     * 스트리밍 호출이 실패하면 지금까지 보낸 미리보기를 버리게 하고(onReset) 일반 호출(재시도 포함)로 대체한다.
     */
    @Override
    public GeneratedStory generate(StoryPrompt storyPrompt, StoryStreamListener listener) {
        GeneratedStory story;
        try {
            story = titled(parts > 1 ? generateInParts(storyPrompt, listener) : generateStreaming(storyPrompt, listener));
        } catch (Exception e) {
            log.warn("Gemini 스트리밍 생성 실패 — 일반 호출로 대체. message: {}", e.getMessage());
            listener.onReset();
            story = titled(generatePlain(storyPrompt));
            listener.onTitle(story.title());
            listener.onContentDelta(story.content());
        }
        return expandIfShort(story, storyPrompt, listener);
    }

    private GeneratedStory generateStreaming(StoryPrompt storyPrompt, StoryStreamListener listener) {
        String prompt = buildPrompt(storyPrompt, LENGTH_SINGLE);
        log.info("Gemini 스트리밍 요청 시작 - url: {}", streamUrl());
        StreamResult result = streamStory(List.of(userTurn(prompt)), listener);
        log.info("Gemini 스트리밍 응답 완료 - 텍스트 길이: {}, finishReason: {}",
                result.raw().length(), result.finishReason());
        return parseDelimited(result.raw());
    }

    // ── 나누어 쓰기 ────────────────────────────────────────────────────────

    /**
     * 첫 장면 묶음을 쓰게 한 뒤, 같은 대화에 이어서 다음 묶음을 차례로 쓰게 한다 (마지막 묶음에서 결말).
     * 이어 쓴 조각은 앞부분 뒤에 그대로 붙여 listener 로 전달하므로 화면에서는 한 편이 끊김 없이 써진다.
     * 어느 단계든 실패하면 예외를 던지고, 호출한 쪽에서 미리보기를 초기화한 뒤 한 번에 쓰는 방식으로 대체한다.
     */
    private GeneratedStory generateInParts(StoryPrompt storyPrompt, StoryStreamListener listener) {
        boolean three = parts >= 3;
        String firstPrompt = buildPrompt(storyPrompt, firstLength(storyPrompt, three));

        log.info("Gemini 스트리밍 요청 시작 (1번째 부분) - url: {}", streamUrl());
        StreamResult first = streamStory(List.of(userTurn(firstPrompt)), listener);
        GeneratedStory firstPart = parseDelimited(first.raw());
        log.info("1번째 부분 완료 - {}자, finishReason: {}", firstPart.content().length(), first.finishReason());

        List<Map<String, Object>> contents = new ArrayList<>();
        contents.add(userTurn(firstPrompt));
        contents.add(modelTurn(first.raw()));
        StringBuilder content = new StringBuilder(firstPart.content());
        int partNo = 1;
        // 첫 부분에 제목이 없으면(모델이 제목을 끝으로 미룬 경우) 뒤에 붙어 온 제목을 쓴다
        String title = firstPart.title();

        if (three) {
            title = titleOr(title, continueStory(contents, content, withCast(middlePart(storyPrompt), storyPrompt, content.toString()), ++partNo, listener));
        }
        // 부분마다 분량이 기대보다 짧게 나오면, 결말을 쓰기 전에 장면을 더 이어 쓰게 해 분량을 채운다
        for (int extra = 0; extra < MAX_EXTRA_PARTS && content.length() < lengthBeforeEnding; extra++) {
            log.info("결말 전 분량 부족 ({}자 / {}자) — 장면 추가 요청", content.length(), lengthBeforeEnding);
            title = titleOr(title, continueStory(contents, content, withCast(extraPart(storyPrompt), storyPrompt, content.toString()), ++partNo, listener));
        }
        // 마지막 부분을 쓰기 직전에, 지금까지 쓴 글에 아직 안 나온 인물을 코드로 확인해 알려 준다 (추가 호출 없음)
        String lastPrompt = lastPartPrompt(three ? "6~7" : "5~7", storyPrompt, content.toString());
        title = titleOr(title, continueStory(contents, content, lastPrompt, ++partNo, listener));
        log.info("나누어 쓰기 완료 - {}번 호출, 전체 {}자", partNo, content.length());
        if (firstPart.title().isBlank()) {
            log.warn("첫 부분에 제목이 없었음 — 사용한 제목: '{}'", titleOr(title, UNTITLED));
            listener.onTitle(titleOr(title, UNTITLED));
        }
        return new GeneratedStory(titleOr(title, UNTITLED), content.toString());
    }

    /** 같은 대화에 prompt 를 이어 보내 다음 부분을 받아 content 뒤에 붙인다 */
    /** @return 이 부분에 제목이 붙어 왔으면 그 제목, 아니면 "" */
    private String continueStory(List<Map<String, Object>> contents, StringBuilder content, String prompt,
                               int partNo, StoryStreamListener listener) {
        contents.add(userTurn(prompt));
        listener.onContentDelta(PART_SEPARATOR);
        // 이어 쓴 부분 맨 앞의 공백·줄바꿈은 버린다 (앞부분과의 사이는 PART_SEPARATOR 하나로 통일)
        boolean[] started = {false};
        Consumer<String> onText = chunk -> {
            String text = started[0] ? chunk : chunk.stripLeading();
            if (text.isEmpty()) return;
            started[0] = true;
            listener.onContentDelta(text);
        };
        StreamResult next = null;
        long delay = partRetryDelayMs;
        for (int attempt = 0; next == null; attempt++) {
            try {
                next = stream(contents, onText);
            } catch (RuntimeException e) {
                // 이미 화면에 글이 나간 뒤라면 다시 시도하지 않는다 (같은 내용이 두 번 보이므로)
                if (started[0] || attempt >= PART_RETRIES) throw e;
                log.warn("{}번째 부분 호출 실패 ({}/{}) — {}ms 뒤 다시 시도. message: {}",
                        partNo, attempt + 1, PART_RETRIES + 1, delay, e.getMessage());
                sleep(delay);
                delay *= 3;
            }
        }
        String[] split = splitMarkers(next.raw());
        String part = split[1];
        log.info("{}번째 부분 완료 - {}자, finishReason: {}", partNo, part.length(), next.finishReason());
        if (part.isBlank()) {
            throw new IllegalStateException(partNo + "번째 부분 응답이 비어 있습니다.");
        }
        contents.add(modelTurn(next.raw()));
        trimDangling(content);
        content.append(PART_SEPARATOR).append(part);
        return split[0];
    }

    private static void sleep(long ms) {
        if (ms <= 0) return;
        try {
            Thread.sleep(ms);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
        }
    }

    private static final String PART_SEPARATOR = "\n\n";

    /**
     * 앞부분이 문장 중간에서 끊겼으면("…몰라 했다. 가져") 끊긴 토막을 버린다 —
     * 이어 쓰는 응답은 그 문장을 처음부터 다시 쓰므로("가져온 …") 그대로 붙이면 토막이 두 번 보인다.
     */
    static void trimDangling(StringBuilder content) {
        int end = content.length();
        while (end > 0 && Character.isWhitespace(content.charAt(end - 1))) end--;
        int last = -1;
        for (int i = end - 1; i >= 0 && end - i <= 80; i--) {
            if (".!?…\"”’".indexOf(content.charAt(i)) >= 0) { last = i; break; }
        }
        if (last >= 0 && last < end - 1) content.setLength(last + 1);
    }

    /** 제목을 받지 못했을 때 쓰는 이름 — 작가가 고치기 화면에서 바꿀 수 있다 */
    static final String UNTITLED = "제목 없는 이야기";

    /**
     * 표시가 어디에 붙어 왔든 {제목, 본문}으로 나눈다 (제목이 없으면 "").
     * 모델이 제목을 본문 뒤에 붙이거나("본문 … [TITLE] 제목"), 이어 쓴 부분에 표시를 다시 붙이는 일이 있다.
     */
    static String[] splitMarkers(String raw) {
        String body = raw.strip();
        String upper = body.toUpperCase();
        int titleAt = upper.lastIndexOf("[TITLE]");
        int contentAt = upper.indexOf("[CONTENT]");
        String title = "";
        if (titleAt >= 0 && contentAt > titleAt) {
            // 앞에 붙은 꼴: [TITLE] 제목 [CONTENT] 본문
            title = cleanTitle(body.substring(titleAt + "[TITLE]".length(), contentAt));
            body = body.substring(contentAt + "[CONTENT]".length()).strip();
        } else {
            if (titleAt >= 0) {
                // 뒤에 붙은 꼴: 본문 [TITLE] 제목 — 제목은 표시 다음 한 줄
                String firstLine = body.substring(titleAt + "[TITLE]".length()).strip().split("\\r?\\n", 2)[0];
                if (firstLine.length() <= 40) title = cleanTitle(firstLine);
                body = body.substring(0, titleAt).strip();
            }
            contentAt = body.toUpperCase().indexOf("[CONTENT]");
            if (contentAt >= 0) body = body.substring(contentAt + "[CONTENT]".length()).strip();
        }
        return new String[]{title, body};
    }

    private static String titleOr(String title, String fallback) {
        return title != null && !title.isBlank() ? title : fallback;
    }

    private static Map<String, Object> modelTurn(String text) {
        return Map.of("role", "model", "parts", List.of(Map.of("text", text)));
    }

    private static Map<String, Object> userTurn(String text) {
        return Map.of("role", "user", "parts", List.of(Map.of("text", text)));
    }

    /** "[TITLE] 제목 [CONTENT] 본문" 형식 응답을 스트리밍으로 받으며 제목·본문 조각을 listener 로 전달한다 */
    private StreamResult streamStory(List<Map<String, Object>> contents, StoryStreamListener listener) {
        StoryStreamParser parser = new StoryStreamParser(listener);
        return stream(contents, parser::feed);
    }

    /** 스트리밍 호출 결과 — 원문 전체와 종료 사유(STOP / MAX_TOKENS 등, 응답에 없으면 null) */
    private record StreamResult(String raw, String finishReason) { }

    /** 스트리밍 호출 — 사고 과정을 뺀 텍스트 조각을 onText 로 넘기고, 전체를 모아 돌려준다 */
    private StreamResult stream(List<Map<String, Object>> contents, Consumer<String> onText) {
        Map<String, Object> body = Map.of(
                "contents", contents,
                "generationConfig", Map.of("maxOutputTokens", MAX_OUTPUT_TOKENS)
        );

        StringBuilder collected = new StringBuilder();
        String[] finishReason = {null};
        JsonNode[] usageMetadata = {null};
        try {
            restTemplate.execute(streamUrl(), HttpMethod.POST,
                request -> {
                    request.getHeaders().setContentType(MediaType.APPLICATION_JSON);
                    request.getHeaders().set("x-goog-api-key", apiKey);
                    objectMapper.writeValue(request.getBody(), body);
                },
                response -> {
                    try (BufferedReader reader = new BufferedReader(
                            new InputStreamReader(response.getBody(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) {
                            if (!line.startsWith("data:")) continue;
                            JsonNode event = readStreamEvent(line.substring(5).strip());
                            if (event == null) continue;
                            String text = extractStreamText(event);
                            if (!text.isEmpty()) {
                                collected.append(text);
                                onText.accept(text);
                            }
                            String reason = event.path("candidates").path(0).path("finishReason").asText("");
                            if (!reason.isEmpty()) finishReason[0] = reason;
                            // 토큰 수는 스트림 뒤쪽 이벤트에 실려 오므로 마지막 것을 쓴다
                            if (event.has("usageMetadata")) usageMetadata[0] = event.get("usageMetadata");
                        }
                    }
                    return null;
                });
        } catch (RuntimeException e) {
            recordFailure(e);
            throw e;
        }
        recordUsage(usageMetadata[0]);

        String raw = collected.toString().strip();
        if (raw.isEmpty()) {
            throw new RuntimeException("Gemini 스트리밍 응답이 비어 있습니다.");
        }
        return new StreamResult(raw, finishReason[0]);
    }

    /** generateContent URL 에서 스트리밍 URL 을 만든다 (…:streamGenerateContent?alt=sse) */
    private String streamUrl() {
        return apiUrl.replace(":generateContent", ":streamGenerateContent") + "?alt=sse";
    }

    private JsonNode readStreamEvent(String json) {
        if (json.isEmpty() || "[DONE]".equals(json)) return null;
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            throw new RuntimeException("Gemini 스트림 이벤트 파싱 실패: " + e.getMessage(), e);
        }
    }

    /** 스트림 이벤트 한 건에서 본문 텍스트만 꺼낸다 — 사고 과정(thought) 파트는 제외 */
    private static String extractStreamText(JsonNode event) {
        JsonNode parts = event.path("candidates").path(0).path("content").path("parts");
        StringBuilder text = new StringBuilder();
        for (JsonNode part : parts) {
            if (!part.path("thought").asBoolean(false)) {
                text.append(part.path("text").asText(""));
            }
        }
        return text.toString();
    }

    // ── 분량 보정 ──────────────────────────────────────────────────────────

    /**
     * 본문이 minContentLength 보다 짧으면 같은 이야기를 보강해 한 번 다시 쓴다.
     * 이미 결말까지 쓴 이야기라 "이어쓰기"가 아니라 줄거리·결말을 유지한 "다시 쓰기"로 요청한다.
     * 다시 쓴 결과가 끝까지 생성되지 않았거나(MAX_TOKENS 등) 오히려 짧으면 원래 본문을 쓴다 — 보강 실패로 책 생성이 실패하지는 않는다.
     */
    private GeneratedStory expandIfShort(GeneratedStory story, StoryPrompt storyPrompt, StoryStreamListener listener) {
        int length = story.content().length();
        if (minContentLength <= 0 || length >= minContentLength) return story;

        log.info("본문이 짧아 보강 요청 - 길이: {}자 (최소 {}자)", length, minContentLength);
        listener.onRevise();
        try {
            StreamResult result = streamStory(List.of(userTurn(buildExpandPrompt(story, storyPrompt))), listener);
            if (result.finishReason() != null && !"STOP".equals(result.finishReason())) {
                throw new IllegalStateException("보강 응답이 끝까지 생성되지 않음 - finishReason: " + result.finishReason());
            }
            String expanded = parseDelimited(result.raw()).content();
            if (expanded.length() <= length) {
                throw new IllegalStateException("보강 결과가 원문보다 길지 않음 - " + expanded.length() + "자");
            }
            log.info("본문 보강 완료 - {}자 → {}자", length, expanded.length());
            // 제목은 원래 것을 유지 (보강 프롬프트도 같은 제목을 쓰게 하지만, 모델이 바꿔도 저장은 원래 제목)
            return new GeneratedStory(story.title(), expanded);
        } catch (Exception e) {
            log.warn("본문 보강 실패 — 원래 본문 사용. message: {}", e.getMessage());
            listener.onReset();
            listener.onTitle(story.title());
            listener.onContentDelta(story.content());
            return story;
        }
    }

    // ── 응답 파싱 ──────────────────────────────────────────────────────────

    private GeneratedStory parseResponse(String responseBody) {
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode candidates = root.path("candidates");
            if (candidates.isEmpty()) {
                throw new RuntimeException("Gemini 응답에 candidates가 없습니다. 응답: " + responseBody);
            }

            String raw = candidates.get(0)
                    .path("content").path("parts").get(0).path("text").asText().strip();

            log.info("Gemini 원본 응답 텍스트 길이: {}", raw.length());

            return parseDelimited(raw);

        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("AI 응답 파싱 실패: " + e.getMessage(), e);
        }
    }

    /** 제목을 감싼 괄호·따옴표와 끝의 마침표를 뗀다 — 모델이 "[두 번째 빈자리]"처럼 기호째 내놓는 일이 있다 */
    static String cleanTitle(String raw) {
        String title = raw.strip();
        String before;
        do {
            before = title;
            title = title.replaceAll("^[\\[\\]「」『』<>《》\"'“”‘’*#\\s]+", "")
                    .replaceAll("[\\[\\]「」『』<>《》\"'“”‘’*#.\\s]+$", "");
        } while (!title.equals(before));
        return title.isBlank() ? raw.strip() : title;
    }

    /**
     * [TITLE] ~ [CONTENT] 구분자로 title/content 추출.
     * 파싱 실패 시 첫 줄을 title, 나머지를 content로 사용하는 fallback 적용.
     */
    private GeneratedStory parseDelimited(String raw) {
        Pattern pattern = Pattern.compile(
                "\\[TITLE]\\s*(.+?)\\s*\\[CONTENT]\\s*(.+)",
                Pattern.DOTALL | Pattern.CASE_INSENSITIVE
        );
        Matcher matcher = pattern.matcher(raw);

        if (matcher.find()) {
            String title   = cleanTitle(matcher.group(1));
            String content = matcher.group(2).strip();
            if (!title.isBlank() && !content.isBlank()) {
                log.info("구분자 파싱 성공 - title: '{}', contentLength: {}", title, content.length());
                return new GeneratedStory(title, content);
            }
        }

        // 제목이 본문 뒤에 붙었거나 아예 없는 경우 — 표시를 제목으로 저장하지 않는다 (제목은 "" 일 수 있다)
        if (raw.toUpperCase().contains("[CONTENT]") || raw.toUpperCase().contains("[TITLE]")) {
            String[] split = splitMarkers(raw);
            if (!split[1].isBlank()) {
                log.warn("구분자 순서가 어긋남 — 제목: '{}', contentLength: {}", split[0], split[1].length());
                return new GeneratedStory(split[0], split[1]);
            }
        }

        // fallback: 첫 줄 title, 나머지 content
        log.warn("구분자 파싱 실패 — fallback 적용. raw 앞 200자: {}",
                raw.length() > 200 ? raw.substring(0, 200) : raw);
        String[] lines = raw.split("\\r?\\n", 2);
        String title   = lines[0].strip();
        String content = lines.length > 1 ? lines[1].strip() : "";

        if (title.isBlank() || content.isBlank()) {
            throw new RuntimeException("AI 응답에서 title 또는 content를 추출할 수 없습니다. raw: " + raw);
        }
        return new GeneratedStory(title, content);
    }
}
