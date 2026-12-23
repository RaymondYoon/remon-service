package com.remon.user.service;

import com.remon.logging.MaskingUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

/**
 * 인증번호 메일 발송 — 메일 서비스의 HTTP API 를 쓴다 (Railway 는 SMTP 포트를 막는 요금제가 있어 SMTP 를 쓰지 않는다).
 * 기본값은 Brevo 의 트랜잭션 메일 API 형식 (POST, api-key 헤더, sender / to / subject / htmlContent).
 * mail.log-only=true (dev) 면 보내지 않고 로그에만 남긴다.
 */
@Slf4j
@Component
public class VerificationMailSender {

    @Value("${mail.api-key:}")
    private String apiKey;

    @Value("${mail.api-url:https://api.brevo.com/v3/smtp/email}")
    private String apiUrl;

    @Value("${mail.from:}")
    private String from;

    @Value("${mail.from-name:Remon}")
    private String fromName;

    @Value("${mail.log-only:false}")
    private boolean logOnly;

    private final RestTemplate restTemplate;

    public VerificationMailSender() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(10_000);
        this.restTemplate = new RestTemplate(factory);
    }

    /** 메일을 보낼 수 있는 설정인지 */
    public boolean isConfigured() {
        return logOnly || (!apiKey.isBlank() && !from.isBlank());
    }

    public void sendCode(String email, String code, int validMinutes) {
        if (logOnly) {
            log.info("[mail.log-only] 인증번호 {} → {}", code, MaskingUtil.maskEmail(email));
            return;
        }
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("api-key", apiKey);
        Map<String, Object> body = Map.of(
                "sender", Map.of("name", fromName, "email", from),
                "to", List.of(Map.of("email", email)),
                "subject", "[Remon] 가입 인증번호 " + code,
                "htmlContent", "<div style=\"font-family:sans-serif;font-size:15px;line-height:1.7;color:#18181b\">"
                        + "<p>Remon 가입 인증번호입니다.</p>"
                        + "<p style=\"font-size:28px;font-weight:700;letter-spacing:6px\">" + code + "</p>"
                        + "<p>" + validMinutes + "분 안에 가입 화면에 입력해 주세요. 요청한 적이 없다면 이 메일은 무시하셔도 됩니다.</p></div>");
        try {
            restTemplate.postForEntity(apiUrl, new HttpEntity<>(body, headers), String.class);
            log.info("인증번호 메일 발송: {}", MaskingUtil.maskEmail(email));
        } catch (Exception e) {
            log.error("인증번호 메일 발송 실패: {} - {}", MaskingUtil.maskEmail(email), e.getMessage());
            throw new IllegalStateException("인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
    }
}
