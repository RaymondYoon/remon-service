package com.remon.alert;

import com.remon.alert.OpsAlertService.Kind;
import com.remon.user.service.VerificationMailSender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OpsAlertServiceTest {

    private static final String ADMIN = "ops@test.com";

    @Mock private VerificationMailSender mailSender;

    private Instant now = Instant.parse("2026-12-27T03:00:00Z");
    private final Clock clock = new Clock() {
        @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    };

    @BeforeEach
    void setUp() {
        when(mailSender.isConfigured()).thenReturn(true);
        when(mailSender.sendOpsAlert(anyString(), anyString(), anyString())).thenReturn(true);
    }

    private OpsAlertService service(String mailTo) {
        return new OpsAlertService(mailSender, clock, mailTo, 3, 30, 60, "https://web.test");
    }

    private void pass(Duration duration) {
        now = now.plus(duration);
    }

    @Test
    @DisplayName("30분 안에 3건이 쌓이면 메일을 한 번 보낸다")
    void sendsWhenThresholdReached() {
        OpsAlertService alerts = service(ADMIN);

        alerts.record(Kind.GENERATION_FAILED, "책 1: 503");
        alerts.record(Kind.GENERATION_FAILED, "책 2: 503");
        verify(mailSender, never()).sendOpsAlert(anyString(), anyString(), anyString());

        alerts.record(Kind.GENERATION_FAILED, "책 3: <b>503</b>");

        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        verify(mailSender).sendOpsAlert(eq(ADMIN), contains("책 생성 실패 3건"), html.capture());
        // 실패 내용은 그대로 넣지 않고 HTML 로 해석되지 않게 바꾼다
        assertThat(html.getValue()).contains("책 1: 503").contains("&lt;b&gt;503&lt;/b&gt;").contains("https://web.test/admin");
    }

    @Test
    @DisplayName("띄엄띄엄 난 실패는 알리지 않는다")
    void ignoresSparseFailures() {
        OpsAlertService alerts = service(ADMIN);

        for (int i = 0; i < 5; i++) {
            alerts.record(Kind.GENERATION_FAILED, "책 " + i);
            pass(Duration.ofMinutes(20));
        }

        verify(mailSender, never()).sendOpsAlert(anyString(), anyString(), anyString());
    }

    @Test
    @DisplayName("같은 종류는 한 시간에 한 번만 보내고, 다른 종류는 따로 센다")
    void cooldownPerKind() {
        OpsAlertService alerts = service(ADMIN);

        for (int i = 0; i < 10; i++) alerts.record(Kind.COVER_FAILED, "책 " + i);
        verify(mailSender, times(1)).sendOpsAlert(anyString(), contains("표지 생성 실패"), anyString());

        for (int i = 0; i < 3; i++) alerts.record(Kind.GENERATION_FAILED, "책 " + i);
        verify(mailSender, times(1)).sendOpsAlert(anyString(), contains("책 생성 실패"), anyString());

        pass(Duration.ofMinutes(61));
        for (int i = 0; i < 3; i++) alerts.record(Kind.COVER_FAILED, "책 " + i);
        verify(mailSender, times(2)).sendOpsAlert(anyString(), contains("표지 생성 실패"), anyString());
    }

    @Test
    @DisplayName("한도·크레딧 알림은 한 건만 있어도 바로 보내고, 정해 둔 시간 동안 다시 보내지 않는다")
    void immediateKinds() {
        OpsAlertService alerts = service(ADMIN);

        alerts.record(Kind.LOW_CREDIT, "남은 크레딧 약 $0.47");
        alerts.record(Kind.LOW_CREDIT, "남은 크레딧 약 $0.46");
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        verify(mailSender, times(1)).sendOpsAlert(eq(ADMIN), eq("[Remon] OpenAI 크레딧이 얼마 남지 않음"), html.capture());
        assertThat(html.getValue()).contains("$0.47").doesNotContain("$0.46");

        pass(Duration.ofHours(23));
        alerts.record(Kind.LOW_CREDIT, "남은 크레딧 약 $0.40");
        verify(mailSender, times(1)).sendOpsAlert(anyString(), contains("크레딧"), anyString());

        pass(Duration.ofHours(2));
        alerts.record(Kind.LOW_CREDIT, "남은 크레딧 약 $0.30");
        verify(mailSender, times(2)).sendOpsAlert(anyString(), contains("크레딧"), anyString());

        alerts.record(Kind.AI_QUOTA, "Gemini: 429 RESOURCE_EXHAUSTED");
        verify(mailSender, times(1)).sendOpsAlert(anyString(), eq("[Remon] AI 한도 초과"), anyString());
    }

    @Test
    @DisplayName("보내지 못했으면 다음 실패 때 다시 시도한다")
    void retriesAfterSendFailure() {
        when(mailSender.sendOpsAlert(anyString(), anyString(), anyString())).thenReturn(false, true);
        OpsAlertService alerts = service(ADMIN);

        for (int i = 0; i < 4; i++) alerts.record(Kind.GENERATION_FAILED, "책 " + i);

        verify(mailSender, times(2)).sendOpsAlert(anyString(), anyString(), anyString());
    }

    @Test
    @DisplayName("받는 주소나 메일 설정이 없으면 아무것도 하지 않는다")
    void offWithoutRecipientOrMailSetup() {
        OpsAlertService noRecipient = service(" ");
        for (int i = 0; i < 5; i++) noRecipient.record(Kind.GENERATION_FAILED, "책 " + i);

        when(mailSender.isConfigured()).thenReturn(false);
        OpsAlertService noMail = service(ADMIN);
        for (int i = 0; i < 5; i++) noMail.record(Kind.GENERATION_FAILED, "책 " + i);

        verify(mailSender, never()).sendOpsAlert(anyString(), anyString(), anyString());
    }

    @Test
    @DisplayName("메일 쪽에서 오류가 나도 예외를 밖으로 던지지 않는다")
    void neverThrows() {
        when(mailSender.sendOpsAlert(anyString(), anyString(), anyString())).thenThrow(new RuntimeException("boom"));
        OpsAlertService alerts = service(ADMIN);

        assertThatCode(() -> {
            for (int i = 0; i < 3; i++) alerts.record(Kind.GENERATION_FAILED, null);
        }).doesNotThrowAnyException();
        verify(mailSender).sendOpsAlert(any(), any(), any());
    }
}
