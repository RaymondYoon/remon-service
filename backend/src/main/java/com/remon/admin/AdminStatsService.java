package com.remon.admin;

import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.config.BusinessTime;
import com.remon.like.BookLikeRepository;
import com.remon.report.ReportRepository;
import com.remon.report.ReportStatus;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.repository.UserRepository;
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
