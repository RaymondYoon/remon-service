package com.remon.user.service;

import com.remon.book.repository.BookRepository;
import com.remon.library.repository.UserBookRepository;
import com.remon.logging.MaskingUtil;
import com.remon.user.entity.Role;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.IsoFields;
import java.util.Optional;

@Service
@Transactional
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder bCryptPasswordEncoder;
    private final UserBookRepository userBookRepository;
    private final BookRepository bookRepository;
    private final com.remon.like.BookLikeRepository bookLikeRepository;
    private final com.remon.report.ReportRepository reportRepository;
    private final com.remon.block.UserBlockRepository userBlockRepository;

    public UserService(UserRepository userRepository, BCryptPasswordEncoder bCryptPasswordEncoder,
                       UserBookRepository userBookRepository, BookRepository bookRepository,
                       com.remon.like.BookLikeRepository bookLikeRepository,
                       com.remon.report.ReportRepository reportRepository,
                       com.remon.block.UserBlockRepository userBlockRepository){
        this.userBlockRepository = userBlockRepository;
        this.bookLikeRepository = bookLikeRepository;
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.bCryptPasswordEncoder = bCryptPasswordEncoder;
        this.userBookRepository = userBookRepository;
        this.bookRepository = bookRepository;
    }

    public User login (String email, String password) {
        log.info("로그인 시도: {}", MaskingUtil.maskEmail(email));
        Optional<User> userOptional = userRepository.findByEmail(email);
        if (userOptional.isPresent()) {
            User user = userOptional.get();
            if (bCryptPasswordEncoder.matches(password, user.getPassword())) {
                log.info("로그인 성공: {}", MaskingUtil.maskEmail(email));
                return user;
            } else {
                log.warn("로그인 실패 - 비밀번호 불일치: {}", MaskingUtil.maskEmail(email));
                throw new IllegalStateException(LOGIN_FAILED_MESSAGE);
            }
        } else {
            log.warn("로그인 실패 - 존재하지 않는 이메일: {}", MaskingUtil.maskEmail(email));
            throw new IllegalStateException(LOGIN_FAILED_MESSAGE);
        }
    }

    /** 가입 여부를 알아낼 수 없도록 이메일이 없을 때와 비밀번호가 틀렸을 때 같은 문구를 쓴다 */
    private static final String LOGIN_FAILED_MESSAGE = "이메일 또는 비밀번호가 올바르지 않습니다.";

    /** 이미 가입된 이메일일 때 — 어떤 방식으로 가입했는지 알려 준다 */
    public static String existingAccountMessage(User existing) {
        return "kakao".equals(existing.getProvider())
                ? "카카오로 가입된 이메일입니다. 카카오 로그인을 이용해 주세요."
                : "이미 가입된 이메일입니다. 로그인해 주세요.";
    }

    public User registerUser(String email, String password, String provider, String providerId, String nickname){
        return registerUser(email, password, provider, providerId, nickname, false);
    }

    public User registerUser(String email, String password, String provider, String providerId, String nickname,
                             boolean emailVerified){
        log.info("회원가입 시도: {}", MaskingUtil.maskEmail(email));
        if (userRepository.existsByEmail(email)) {
            log.warn("회원가입 실패 - 이미 존재하는 이메일: {}", MaskingUtil.maskEmail(email));
            throw new IllegalStateException(userRepository.findByEmail(email)
                    .map(UserService::existingAccountMessage).orElse("이미 가입된 이메일입니다. 로그인해 주세요."));
        }
        if (nickname != null && userRepository.existsByNickname(nickname)) {
            throw new IllegalStateException("이미 사용 중인 닉네임입니다.");
        }
        String encodedPassword = bCryptPasswordEncoder.encode(password);
        User user = User.builder()
                .email(email)
                .password(encodedPassword)
                .provider(provider != null && !provider.isBlank() ? provider : "local")
                .providerId(providerId)
                .nickname(nickname)
                .role(Role.USER)
                .emailVerified(emailVerified)
                .build();

        log.info("회원가입 완료: {}", MaskingUtil.maskEmail(email));
        return userRepository.save(user);
    }

    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }

    /** 이메일로 사용자 조회 — 없으면 UserNotFoundException(404) */
    public User getByEmail(String email) {
        return userRepository.getByEmail(email);
    }

    public Optional<User> findById(Long id) {
        return userRepository.findById(id);
    }

    public Optional<User> findByProviderAndProviderId(String provider, String providerID){
        return userRepository.findByProviderAndProviderId(provider, providerID);
    }

    public java.util.List<User> findAll(){
        return userRepository.findAll();
    }

    public void updateNickname(String email, String nickname) {
        User user = userRepository.getByEmail(email);

        if (!user.getNickname().equals(nickname) && userRepository.existsByNickname(nickname)) {
            throw new IllegalStateException("이미 사용 중인 닉네임입니다.");
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime changedAt = user.getNicknameChangedAt();

        if (changedAt != null) {
            boolean sameWeek = now.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR) == changedAt.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR)
                    && now.get(IsoFields.WEEK_BASED_YEAR) == changedAt.get(IsoFields.WEEK_BASED_YEAR);
            if (sameWeek) {
                if (user.getNicknameChangeCount() >= 2) {
                    throw new IllegalStateException("이번 주 닉네임 변경 횟수를 초과했습니다. (주 2회 제한)");
                }
                user.updateNickname(nickname);
            } else {
                user.resetNicknameCountAndUpdate(nickname);
            }
        } else {
            user.updateNickname(nickname);
        }

        bookRepository.updateAuthorByPublishedBy(user.getId(), nickname);
    }

    public void updateAvatar(String email, String avatar) {
        if (!Avatar.isValid(avatar)) {
            throw new IllegalArgumentException("선택할 수 없는 프로필 캐릭터입니다.");
        }
        userRepository.getByEmail(email).updateAvatar(avatar);
    }

    public void deleteAccount(String email) {
        log.info("회원 탈퇴 요청: {}", MaskingUtil.maskEmail(email));
        User user = userRepository.getByEmail(email);
        userBookRepository.deleteByUserId(user.getId());
        // 좋아요: 각 책의 좋아요 수를 먼저 줄이고 기록을 지운다
        bookRepository.decrementLikeCountsOf(user.getId());
        bookLikeRepository.deleteByUserId(user.getId());
        reportRepository.deleteByReporterId(user.getId());
        userBlockRepository.deleteByUserId(user.getId());
        userRepository.delete(user);
        log.info("회원 탈퇴 완료: {}", MaskingUtil.maskEmail(email));
    }
}
