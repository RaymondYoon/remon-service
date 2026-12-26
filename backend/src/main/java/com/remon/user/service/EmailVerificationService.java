package com.remon.user.service;

import com.remon.user.entity.EmailVerification;
import com.remon.user.repository.EmailVerificationRepository;
import com.remon.user.repository.UserRepository;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.remon.user.entity.User;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;

/**
 * 이메일 가입 인증번호.
 * 메일 발송 설정(mail.api-key / mail.from)이 없으면 인증 없이 가입된다 — 설정을 넣는 순간부터 필수가 된다.
 * (틀린 횟수를 예외와 함께 남겨야 하므로 클래스에 @Transactional 을 걸지 않는다 — 저장은 호출마다 바로 커밋)
 */
@Service
public class EmailVerificationService {

    static final int CODE_VALID_MINUTES = 10;
    static final int RESEND_COOLDOWN_SECONDS = 60;
    static final int MAX_ATTEMPTS = 5;
    /** 한 이메일로 한 시간에 보낼 수 있는 인증번호 수 (메일 폭탄·무차별 대입 방지) */
    static final int MAX_CODES_PER_HOUR = 5;

    private final Cache<String, AtomicInteger> codesPerHour = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofHours(1)).maximumSize(100_000).build();
    /** 이미 가입된 이메일 안내 메일은 10분에 한 번만 */
    private final Cache<String, Boolean> registeredNoticeSent = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(10)).maximumSize(100_000).build();

    private final EmailVerificationRepository repository;
    private final UserRepository userRepository;
    private final VerificationMailSender mailSender;
    private final SecureRandom random = new SecureRandom();

    public EmailVerificationService(EmailVerificationRepository repository, UserRepository userRepository,
                                    VerificationMailSender mailSender) {
        this.repository = repository;
        this.userRepository = userRepository;
        this.mailSender = mailSender;
    }

    public boolean isRequired() {
        return mailSender.isConfigured();
    }

    /**
     * 인증번호를 만들어 메일로 보낸다.
     * 이미 가입된 이메일이어도 응답은 똑같다(가입 여부를 화면으로 알려 주지 않는다) — 그 메일함으로 안내만 보낸다.
     */
    public void sendCode(String rawEmail) {
        if (!isRequired()) {
            throw new IllegalStateException("이메일 인증을 사용하지 않습니다.");
        }
        String email = normalize(rawEmail);
        User existing = userRepository.findByEmail(email).orElse(null);
        if (existing != null) {
            if (registeredNoticeSent.asMap().putIfAbsent(email.toLowerCase(Locale.ROOT), Boolean.TRUE) == null) {
                mailSender.sendAlreadyRegisteredNotice(email, "kakao".equals(existing.getProvider()));
            }
            return;
        }

        String code = issue(email);
        if (code == null) {
            throw new IllegalStateException("인증번호를 방금 보냈거나 너무 자주 요청했어요. 잠시 뒤에 다시 요청해 주세요.");
        }
        mailSender.sendCode(email, code, CODE_VALID_MINUTES);
    }

    /**
     * 비밀번호 찾기용 인증번호를 보낸다 (가입된 이메일에만 — 호출부가 확인).
     * 가입용과 같은 표를 쓴다: 가입용은 가입 전 이메일, 찾기용은 가입된 이메일이라 서로 겹치지 않는다.
     * @param passwordless 비밀번호가 없는 계정(카카오로만 가입) — 인증번호 대신 카카오로 로그인하라는 안내를 보낸다
     * @return 방금(1분 안에) 이미 보냈으면 false — 보내지 않는다
     */
    public boolean sendPasswordResetCode(String rawEmail, boolean passwordless) {
        String email = normalize(rawEmail);
        String code = issue(email);
        if (code == null) return false;
        if (passwordless) {
            mailSender.sendKakaoLoginNotice(email);
        } else {
            mailSender.sendPasswordResetCode(email, code, CODE_VALID_MINUTES);
        }
        return true;
    }

    /** 새 인증번호를 만들어 저장한다. @return 인증번호, 다시 받기 대기 시간(1분) 안이거나 한 시간 한도를 넘었으면 null */
    private String issue(String email) {
        LocalDateTime now = LocalDateTime.now();
        EmailVerification verification = repository.findByEmail(email).orElse(null);
        if (verification != null && verification.getSentAt().plusSeconds(RESEND_COOLDOWN_SECONDS).isAfter(now)) {
            return null;
        }
        AtomicInteger sent = codesPerHour.get(email.toLowerCase(Locale.ROOT), key -> new AtomicInteger());
        if (sent.incrementAndGet() > MAX_CODES_PER_HOUR) {
            return null;
        }

        String code = String.format("%06d", random.nextInt(1_000_000));
        LocalDateTime expiresAt = now.plusMinutes(CODE_VALID_MINUTES);
        if (verification == null) {
            verification = EmailVerification.builder()
                    .email(email).codeHash(hash(email, code)).expiresAt(expiresAt).attempts(0).sentAt(now).build();
        } else {
            verification.renew(hash(email, code), expiresAt, now);
        }
        repository.save(verification);
        return code;
    }

    /** 인증번호 확인 — 맞으면 그대로 두고(가입이 끝나면 {@link #consume}), 틀리면 횟수를 올린다 */
    public void verify(String rawEmail, String code) {
        String email = normalize(rawEmail);
        EmailVerification verification = repository.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("인증번호를 먼저 요청해 주세요."));
        if (verification.getExpiresAt().isBefore(LocalDateTime.now())) {
            repository.delete(verification);
            throw new IllegalStateException("인증번호가 만료됐어요. 다시 요청해 주세요.");
        }
        if (verification.getAttempts() >= MAX_ATTEMPTS) {
            repository.delete(verification);
            throw new IllegalStateException("인증번호를 여러 번 틀렸어요. 다시 요청해 주세요.");
        }
        boolean matches = code != null && MessageDigest.isEqual(
                hash(email, code.trim()).getBytes(StandardCharsets.UTF_8),
                verification.getCodeHash().getBytes(StandardCharsets.UTF_8));
        if (!matches) {
            verification.countAttempt();
            repository.save(verification);
            throw new IllegalStateException("인증번호가 올바르지 않습니다.");
        }
    }

    /** 가입이 끝난 뒤 인증번호를 지운다 */
    public void consume(String rawEmail) {
        repository.deleteByEmail(normalize(rawEmail));
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim();
    }

    private static String hash(String email, String code) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest((email + ":" + code).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("해시를 만들 수 없습니다.", e);
        }
    }
}
