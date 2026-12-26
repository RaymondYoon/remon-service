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
        send(email, "[Remon] 가입 인증번호", "<p>가입 인증번호</p>" + codeBlock(code) + footnote(validMinutes));
    }

    /** 비밀번호 찾기 인증번호 */
    public void sendPasswordResetCode(String email, String code, int validMinutes) {
        if (logOnly) {
            log.info("[mail.log-only] 비밀번호 찾기 인증번호 {} → {}", code, MaskingUtil.maskEmail(email));
            return;
        }
        send(email, "[Remon] 비밀번호 재설정 인증번호", "<p>비밀번호 재설정 인증번호</p>" + codeBlock(code) + footnote(validMinutes));
    }

    /** 이미 가입된 이메일로 가입 인증번호를 요청했을 때의 안내 (화면에는 가입 여부를 알려 주지 않는다) */
    public void sendAlreadyRegisteredNotice(String email, boolean kakao) {
        if (logOnly) {
            log.info("[mail.log-only] 이미 가입된 이메일 안내 → {}", MaskingUtil.maskEmail(email));
            return;
        }
        String how = kakao
                ? "카카오로 가입한 계정입니다. 로그인 화면에서 \"카카오로 시작하기\"를 눌러 주세요."
                : "로그인해 주세요. 비밀번호가 기억나지 않으면 로그인 화면의 \"비밀번호 찾기\"를 이용해 주세요.";
        send(email, "[Remon] 이미 가입된 이메일입니다",
                "<p>이 이메일은 이미 Remon 에 가입되어 있습니다.<br>" + how + "</p>" + NOT_REQUESTED);
    }

    /** 비밀번호가 없는 계정(카카오로만 가입)이 비밀번호 찾기를 요청했을 때의 안내 */
    public void sendKakaoLoginNotice(String email) {
        if (logOnly) {
            log.info("[mail.log-only] 카카오 로그인 안내 → {}", MaskingUtil.maskEmail(email));
            return;
        }
        send(email, "[Remon] 카카오로 가입한 계정입니다",
                "<p>카카오로 가입한 계정이라 비밀번호가 없습니다.<br>로그인 화면에서 \"카카오로 시작하기\"를 눌러 주세요.</p>" + NOT_REQUESTED);
    }

    /**
     * 운영 알림 메일 (관리자에게) — 알림 때문에 원래 하던 일이 실패하면 안 되므로 예외를 던지지 않는다.
     *
     * @return 보냈으면(또는 log-only 로 남겼으면) true
     */
    public boolean sendOpsAlert(String email, String subject, String html) {
        if (logOnly) {
            log.info("[mail.log-only] 운영 알림 \"{}\" → {}", subject, MaskingUtil.maskEmail(email));
            return true;
        }
        if (!isConfigured()) return false;
        try {
            send(email, subject, html);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** 제목에는 인증번호를 넣지 않는다 — 알림 미리보기·메일 목록에 번호가 그대로 보이기 때문 */
    private static final String NOT_REQUESTED =
            "<p style=\"font-size:13px;color:#71717a\">요청하지 않았다면 무시해 주세요.</p>";

    private static String footnote(int validMinutes) {
        return "<p style=\"font-size:13px;color:#71717a\">" + validMinutes + "분 동안 유효합니다. 요청하지 않았다면 무시해 주세요.</p>";
    }

    private static String codeBlock(String code) {
        return "<p style=\"font-size:28px;font-weight:700;letter-spacing:6px;margin:8px 0\">" + code + "</p>";
    }

    private void send(String email, String subject, String html) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("api-key", apiKey);
        Map<String, Object> body = Map.of(
                "sender", Map.of("name", fromName, "email", from),
                "to", List.of(Map.of("email", email)),
                "subject", subject,
                "htmlContent", "<div style=\"font-family:sans-serif;font-size:15px;line-height:1.7;color:#18181b\">"
                        + html + "</div>");
        try {
            restTemplate.postForEntity(apiUrl, new HttpEntity<>(body, headers), String.class);
            log.info("메일 발송: {}", MaskingUtil.maskEmail(email));
        } catch (Exception e) {
            log.error("메일 발송 실패: {} - {}", MaskingUtil.maskEmail(email), e.getMessage());
            throw new IllegalStateException("메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
    }
}
