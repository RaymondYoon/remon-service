package com.remon.book.ai;

import com.remon.aiusage.AiUsageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * OpenAI 이미지 모델 기반 표지 이미지 생성기 (모델은 openai.image.model 설정 — gpt-image-1 은 2026-10-23 종료됨).
 * (이전 이름 ImagenService — Google Imagen 이 아니라 OpenAI 를 호출하던 이름/역할 불일치를 정리)
 */
@Service
public class OpenAiCoverImageGenerator implements CoverImageGenerator {

    private static final Logger log = LoggerFactory.getLogger(OpenAiCoverImageGenerator.class);

    @Value("${openai.api-key}")
    private String openaiApiKey;

    private static final int CONNECT_TIMEOUT_MS = 10_000;

    /** 그림 요청에 싣는 이야기 길이 — 장면 설명은 다 들어가고, 본문이 그대로 오면 주인공이 소개되는 앞부분까지 */
    private static final int STORY_LENGTH = 700;

    private final RestTemplate restTemplate;
    private final String quality;
    private final String model;

    /** 호출 횟수·토큰 기록 (관리자 화면의 AI 사용량) — 없으면 기록하지 않는다 */
    private AiUsageService usage;

    @Autowired(required = false)
    void setUsage(AiUsageService usage) {
        this.usage = usage;
    }

    /** 응답의 usage(input_tokens / output_tokens)로 그림 한 장을 기록한다 — 없으면 토큰 0 */
    private void recordUsage(Map<?, ?> responseBody) {
        if (usage == null) return;
        Object tokens = responseBody == null ? null : responseBody.get("usage");
        long input = 0;
        long output = 0;
        if (tokens instanceof Map<?, ?> map) {
            if (map.get("input_tokens") instanceof Number n) input = n.longValue();
            if (map.get("output_tokens") instanceof Number n) output = n.longValue();
        }
        usage.recordSuccess(AiUsageService.OPENAI, input, output);
    }

    /**
     * @param readTimeoutMs 세로 이미지(1024x1536)는 60초를 넘기는 경우가 많아 기본 180초
     * @param quality       low | medium | high | auto — 기본 medium (표지 크기에서 품질 차이는 작고 더 빠르고 저렴)
     * @param model         이미지 모델 ID — OpenAI 가 모델을 종료하면 코드 수정 없이 OPENAI_IMAGE_MODEL 로 교체
     */
    public OpenAiCoverImageGenerator(@Value("${openai.image.timeout-ms:180000}") int readTimeoutMs,
                                     @Value("${openai.image.quality:medium}") String quality,
                                     @Value("${openai.image.model:gpt-image-2.5-sunburst}") String model) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT_MS);
        factory.setReadTimeout(readTimeoutMs);
        this.restTemplate = new RestTemplate(factory);
        this.quality = quality;
        this.model = model;
    }

    @Override
    @SuppressWarnings("unchecked")
    public byte[] generateCoverImage(String title, String genre, String content) {
        try {
            String summary = (content != null && content.length() > STORY_LENGTH)
                    ? content.substring(0, STORY_LENGTH) : (content != null ? content : "");

            String prompt = "Book cover illustration for a Korean short story. " +
                    "Title: " + title + ", Genre: " + genre + ", Story: " + summary + ". " +
                    "Studio Ghibli inspired anime style, soft watercolor, warm pastel colors, " +
                    "minimalist composition, one main visual element. " +
                    "If a person appears, their gender, age and look must match the story exactly " +
                    "(do not turn a man into a woman or the reverse); " +
                    "if the story does not make the main character's gender clear, show scenery or an object instead of a person. " +
                    "absolutely NO TEXT, NO LETTERS, NO WORDS, NO WRITING of any kind";

            Map<String, Object> body = Map.of(
                    "model", model,
                    "prompt", prompt,
                    "n", 1,
                    "size", "1024x1536",
                    "quality", quality
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(openaiApiKey);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);

            ResponseEntity<Map> response = restTemplate.postForEntity(
                    "https://api.openai.com/v1/images/generations", request, Map.class);
            recordUsage(response.getBody());

            if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
                List<Map<String, Object>> data = (List<Map<String, Object>>) response.getBody().get("data");
                if (data != null && !data.isEmpty()) {
                    String b64Json = (String) data.get(0).get("b64_json");
                    if (b64Json != null) {
                        return Base64.getDecoder().decode(b64Json);
                    }
                    String imageUrl = (String) data.get(0).get("url");
                    if (imageUrl != null) {
                        return restTemplate.getForObject(imageUrl, byte[].class);
                    }
                }
            }
        } catch (Exception e) {
            // 그림을 받은 뒤 내려받기에서 난 오류도 여기로 오지만 드물어 호출 실패로 함께 센다
            if (usage != null) usage.recordFailure(AiUsageService.OPENAI, e);
            log.warn("표지 이미지 생성 실패 - title: {}, message: {}", title, e.getMessage());
        }
        return null;
    }
}
