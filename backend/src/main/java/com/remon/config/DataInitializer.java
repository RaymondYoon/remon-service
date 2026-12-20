package com.remon.config;

import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * 관리자 계정 초기화.
 *  - 비밀번호는 환경변수(ADMIN_PASSWORD)로만 주입한다. 값이 없으면 계정을 만들지 않는다.
 *  - 과거 버전이 만든 기본 비밀번호(admin1234) 계정이 남아 있으면 주입된 비밀번호로 교체하고,
 *    주입된 값이 없으면 오류 로그로 알린다.
 */
@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    /** 과거 버전에 하드코딩돼 있던 기본 비밀번호 — 남아 있는지 감지하는 용도로만 쓴다 */
    static final String LEGACY_DEFAULT_PASSWORD = "admin1234";
    static final int MIN_PASSWORD_LENGTH = 12;

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    public DataInitializer(UserRepository userRepository, BCryptPasswordEncoder passwordEncoder,
                           @Value("${admin.email:admin@remon.com}") String adminEmail,
                           @Value("${admin.password:}") String adminPassword) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean passwordUsable = isUsable(adminPassword);
        Optional<User> existing = userRepository.findByEmail(adminEmail);

        if (existing.isEmpty()) {
            if (!passwordUsable) {
                log.warn("ADMIN_PASSWORD 가 없거나 {}자 미만이라 관리자 계정을 만들지 않습니다.", MIN_PASSWORD_LENGTH);
                return;
            }
            userRepository.save(User.builder()
                    .email(adminEmail)
                    .password(passwordEncoder.encode(adminPassword))
                    .provider("local")
                    .nickname("관리자")
                    .role(Role.ADMIN)
                    .build());
            log.info("관리자 계정을 생성했습니다 - email: {}", adminEmail);
            return;
        }

        User admin = existing.get();
        if (admin.getPassword() == null || !passwordEncoder.matches(LEGACY_DEFAULT_PASSWORD, admin.getPassword())) {
            return;
        }
        if (passwordUsable) {
            admin.changePassword(passwordEncoder.encode(adminPassword));
            userRepository.save(admin);
            log.warn("기본 비밀번호를 쓰던 관리자 계정의 비밀번호를 ADMIN_PASSWORD 값으로 교체했습니다.");
        } else {
            log.error("관리자 계정이 알려진 기본 비밀번호를 그대로 쓰고 있습니다. "
                    + "ADMIN_PASSWORD({}자 이상)를 설정하고 재시작하세요.", MIN_PASSWORD_LENGTH);
        }
    }

    private static boolean isUsable(String password) {
        return password != null && password.length() >= MIN_PASSWORD_LENGTH
                && !LEGACY_DEFAULT_PASSWORD.equals(password);
    }
}
