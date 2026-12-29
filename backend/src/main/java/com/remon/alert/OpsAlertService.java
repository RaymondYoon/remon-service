package com.remon.alert;

import com.remon.user.service.VerificationMailSender;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * 운영 알림 — 책 생성·표지 실패가 짧은 시간에 몰리면 관리자에게 메일을 보낸다.
 * (AI 모델 종료·크레딧 소진처럼 "전부 실패하는데 아무도 모르는" 상황을 빨리 알기 위한 것)
 *
 * AI 한도·크레딧 알림(AI_QUOTA·LOW_CREDIT·GEMINI_LIMIT_NEAR)은 한 건만 있어도 바로 보내고, 종류마다 정해 둔 시간 동안 다시 보내지 않는다.
 * alert.window-minutes 동안 alert.threshold 건이 쌓이면 한 번 보내고, 같은 종류는 alert.cooldown-minutes 동안 다시 보내지 않는다.
 * 횟수는 서버 메모리에만 둔다(재시작하면 0부터). 받는 주소(alert.mail-to)나 메일 설정이 없으면 아무것도 하지 않는다.
 * 어떤 경우에도 예외를 던지지 않는다 — 알림 때문에 생성·환불 처리가 실패하면 안 된다.
 */
@Slf4j
@Service
public class OpsAlertService {

    public enum Kind {
        GENERATION_FAILED("책 생성 실패"),
        COVER_FAILED("표지 생성 실패"),
        /** AI 회사가 한도 초과·크레딧 소진으로 요청을 거절함 — 6시간에 한 번 */
        AI_QUOTA("AI 한도 초과", 360),
        /** OpenAI 남은 크레딧(추정)이 기준 아래로 내려감 — 하루에 한 번 */
        LOW_CREDIT("OpenAI 크레딧이 얼마 남지 않음", 1440),
        /** 오늘 Gemini 호출이 하루 한도에 가까워짐 — 12시간에 한 번 */
        GEMINI_LIMIT_NEAR("Gemini 하루 한도에 가까워짐", 720);

        private final String label;
        /** 0 보다 크면 한 건만 있어도 바로 알리고, 이 시간(분) 동안 같은 종류를 다시 보내지 않는다 */
        private final long immediateCooldownMinutes;

        Kind(String label) {
            this(label, 0);
        }

        Kind(String label, long immediateCooldownMinutes) {
            this.label = label;
            this.immediateCooldownMinutes = immediateCooldownMinutes;
        }

        boolean immediate() {
            return immediateCooldownMinutes > 0;
        }
    }

    private static final int MAX_KEPT = 50;
    private static final int MAX_DETAILS_IN_MAIL = 5;
    private static final int MAX_DETAIL_LENGTH = 200;

    private record Failure(Instant at, String detail) {}

    private final VerificationMailSender mailSender;
    private final Clock clock;
    private final String mailTo;
    private final int threshold;
    private final Duration window;
    private final Duration cooldown;
    private final String frontendBaseUrl;

    private final Map<Kind, Deque<Failure>> recent = new EnumMap<>(Kind.class);
    private final Map<Kind, Instant> lastSent = new EnumMap<>(Kind.class);

    public OpsAlertService(VerificationMailSender mailSender, Clock clock,
                           @Value("${alert.mail-to:}") String mailTo,
                           @Value("${alert.threshold:3}") int threshold,
                           @Value("${alert.window-minutes:30}") long windowMinutes,
                           @Value("${alert.cooldown-minutes:60}") long cooldownMinutes,
                           @Value("${frontend.base-url:}") String frontendBaseUrl) {
        this.mailSender      = mailSender;
        this.clock           = clock;
        this.mailTo          = mailTo == null ? "" : mailTo.trim();
        this.threshold       = Math.max(1, threshold);
        this.window          = Duration.ofMinutes(windowMinutes);
        this.cooldown        = Duration.ofMinutes(cooldownMinutes);
        this.frontendBaseUrl = frontendBaseUrl == null ? "" : frontendBaseUrl.trim();
    }

    /** 실패 한 건을 기록하고, 기준을 넘었으면 알림 메일을 보낸다 */
    public void record(Kind kind, String detail) {
        try {
            if (mailTo.isEmpty() || !mailSender.isConfigured()) return;
            List<Failure> toReport = collect(kind, detail);
            if (toReport == null) return;
            boolean sent = mailSender.sendOpsAlert(mailTo, subject(kind, toReport.size()), body(kind, toReport));
            if (sent) {
                log.warn("운영 알림 메일 발송 - {} {}건", kind, toReport.size());
            } else {
                // 보내지 못했으면 다음 실패 때 다시 시도한다
                synchronized (this) {
                    lastSent.remove(kind);
                }
            }
        } catch (Exception e) {
            log.warn("운영 알림 처리 실패 - {}: {}", kind, e.getMessage());
        }
    }

    /** @return 지금 알려야 하면 기간 안의 실패 목록, 아니면 null */
    private synchronized List<Failure> collect(Kind kind, String detail) {
        Instant now = clock.instant();
        Deque<Failure> failures = recent.computeIfAbsent(kind, k -> new ArrayDeque<>());
        failures.addLast(new Failure(now, detail == null ? "" : detail));
        Instant from = now.minus(window);
        while (!failures.isEmpty() && (failures.peekFirst().at().isBefore(from) || failures.size() > MAX_KEPT)) {
            failures.removeFirst();
        }
        if (!kind.immediate() && failures.size() < threshold) return null;
        Instant last = lastSent.get(kind);
        if (last != null && last.plus(cooldownOf(kind)).isAfter(now)) return null;
        lastSent.put(kind, now);
        // 바로 알리는 종류는 방금 일어난 한 건만 싣는다
        return kind.immediate() ? List.of(failures.peekLast()) : new ArrayList<>(failures);
    }

    private Duration cooldownOf(Kind kind) {
        return kind.immediate() ? Duration.ofMinutes(kind.immediateCooldownMinutes) : cooldown;
    }

    private String subject(Kind kind, int count) {
        if (kind.immediate()) return "[Remon] " + kind.label;
        return "[Remon] " + kind.label + " " + count + "건 (최근 " + window.toMinutes() + "분)";
    }

    private String body(Kind kind, List<Failure> failures) {
        StringBuilder html = new StringBuilder();
        if (kind.immediate()) {
            html.append("<p><b>").append(kind.label).append("</b></p><ul>");
        } else {
            html.append("<p>최근 ").append(window.toMinutes()).append("분 동안 <b>").append(kind.label).append("</b>가 ")
                .append(failures.size()).append("건 있었습니다.</p><ul>");
        }
        failures.stream()
                .skip(Math.max(0, failures.size() - MAX_DETAILS_IN_MAIL))
                .forEach(f -> html.append("<li>").append(HtmlUtils.htmlEscape(shorten(f.detail()))).append("</li>"));
        html.append("</ul>");
        if (!frontendBaseUrl.isEmpty()) {
            html.append("<p><a href=\"").append(HtmlUtils.htmlEscape(frontendBaseUrl)).append("/admin\">관리자 화면 열기</a></p>");
        }
        html.append("<p style=\"font-size:13px;color:#71717a\">같은 종류의 알림은 ").append(cooldownOf(kind).toMinutes())
            .append("분에 한 번만 보냅니다.</p>");
        return html.toString();
    }

    private static String shorten(String text) {
        return text.length() <= MAX_DETAIL_LENGTH ? text : text.substring(0, MAX_DETAIL_LENGTH) + "…";
    }
}
