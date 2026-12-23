package com.remon.user.service;

import com.remon.user.entity.EmailVerification;
import com.remon.user.repository.EmailVerificationRepository;
import com.remon.user.repository.UserRepository;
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

    /** 인증번호를 만들어 메일로 보낸다. 이미 가입된 이메일이면 어떤 방식으로 가입했는지 알려 준다. */
    public void sendCode(String rawEmail) {
        if (!isRequired()) {
            throw new IllegalStateException("이메일 인증을 사용하지 않습니다.");
        }
        String email = normalize(rawEmail);
        userRepository.findByEmail(email).ifPresent(existing -> {
            throw new IllegalStateException(UserService.existingAccountMessage(existing));
        });

        LocalDateTime now = LocalDateTime.now();
        EmailVerification verification = repository.findByEmail(email).orElse(null);
        if (verification != null && verification.getSentAt().plusSeconds(RESEND_COOLDOWN_SECONDS).isAfter(now)) {
            throw new IllegalStateException("인증번호를 방금 보냈어요. 1분 뒤에 다시 요청해 주세요.");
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
        mailSender.sendCode(email, code, CODE_VALID_MINUTES);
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
