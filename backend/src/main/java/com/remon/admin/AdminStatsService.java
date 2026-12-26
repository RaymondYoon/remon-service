package com.remon.admin;

import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.config.BusinessTime;
import com.remon.like.BookLikeRepository;
import com.remon.report.ReportRepository;
import com.remon.report.ReportStatus;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.data.domain.Limit;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminStatsService {

    private final UserRepository userRepository;
    private final BookRepository bookRepository;
    private final ReportRepository reportRepository;
    private final ReviewRepository reviewRepository;
    private final BookLikeRepository bookLikeRepository;
    private final BusinessTime businessTime;

    /** 가입자 목록 — 최근 가입한 사람부터 200명, keyword 가 있으면 이메일·닉네임에서 찾는다 */
    @Transactional(readOnly = true)
    public List<AdminUserResponse> getUsers(String keyword) {
        String kw = keyword == null || keyword.isBlank() ? null : keyword.trim();
        List<User> users = userRepository.searchForAdmin(kw, Limit.of(200));
        if (users.isEmpty()) return List.of();
        Map<Long, Long> bookCounts = new HashMap<>();
        for (Object[] row : bookRepository.countBooksByPublishers(users.stream().map(User::getId).toList())) {
            bookCounts.put((Long) row[0], (Long) row[1]);
        }
        return users.stream()
                .map(u -> new AdminUserResponse(u.getId(), u.getEmail(), u.getNickname(), Avatar.orDefault(u.getAvatar()),
                        u.getProvider(), u.getRole().name(),
                        u.getCreated_at() == null ? null : u.getCreated_at().toLocalDate().toString(),
                        bookCounts.getOrDefault(u.getId(), 0L), u.isSuspended()))
                .toList();
    }

    /** "오늘"은 서비스 시간대(한국) 자정부터 */
    @Transactional(readOnly = true)
    public AdminStatsResponse getStats() {
        LocalDateTime today = businessTime.startOfToday();
        return new AdminStatsResponse(
                userRepository.count(),
                userRepository.countCreatedSince(today),
                userRepository.countCreatedSince(today.minusDays(6)),
                bookRepository.count(),
                bookRepository.countByCreatedAtGreaterThanEqual(today),
                bookRepository.countByStatusAndCreatedAtGreaterThanEqual(BookStatus.FAILED, today),
                bookRepository.countByStatusIn(List.of(BookStatus.PENDING, BookStatus.GENERATING)),
                reportRepository.countByStatus(ReportStatus.OPEN),
                bookRepository.countByReportHiddenTrue(),
                reviewRepository.count(),
                bookLikeRepository.count());
    }
}
