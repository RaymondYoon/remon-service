package com.remon.report;

import com.remon.book.entity.Book;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BookNotFoundException;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.review.entity.Review;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@Transactional
public class ReportService {

    private static final Limit LIST_LIMIT = Limit.of(100);
    private static final int EXCERPT_LENGTH = 120;
    /** 서로 다른 사람의 처리 전 신고가 이만큼 쌓인 책은 관리자가 확인할 때까지 목록에서 가린다 */
    static final int AUTO_HIDE_THRESHOLD = 3;

    private final ReportRepository reportRepository;
    private final BookRepository bookRepository;
    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;

    public ReportService(ReportRepository reportRepository, BookRepository bookRepository,
                         ReviewRepository reviewRepository, UserRepository userRepository) {
        this.reportRepository = reportRepository;
        this.bookRepository = bookRepository;
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
    }

    public void report(String email, ReportRequest request) {
        User reporter = userRepository.getByEmail(email);
        Long targetId = request.targetId();
        if (request.targetType() == ReportTargetType.BOOK) {
            if (!bookRepository.existsById(targetId)) throw new BookNotFoundException(targetId);
        } else if (!reviewRepository.existsById(targetId)) {
            throw new BusinessException(ErrorCode.REVIEW_NOT_FOUND, "리뷰를 찾을 수 없습니다. id=" + targetId);
        }
        if (reportRepository.existsByReporterIdAndTargetTypeAndTargetId(
                reporter.getId(), request.targetType(), targetId)) {
            throw new IllegalStateException("이미 신고한 내용이에요.");
        }
        String detail = request.detail() == null || request.detail().isBlank() ? null : request.detail().strip();
        reportRepository.save(new Report(reporter.getId(), request.targetType(), targetId, request.reason(), detail));
        if (request.targetType() == ReportTargetType.BOOK
                && reportRepository.countByTargetTypeAndTargetIdAndStatus(
                        ReportTargetType.BOOK, targetId, ReportStatus.OPEN) >= AUTO_HIDE_THRESHOLD) {
            bookRepository.setReportHidden(targetId, true);
        }
    }

    /** 처리 전 신고 목록 (관리자). 대상이 이미 지워진 신고는 처리된 것으로 바꾸고 목록에서 뺀다 */
    public List<ReportResponse> getOpenReports() {
        List<ReportResponse> result = new ArrayList<>();
        for (Report report : reportRepository.findByStatusOrderByIdDesc(ReportStatus.OPEN, LIST_LIMIT)) {
            ReportResponse response = toResponse(report);
            if (response == null) {
                report.resolve();
            } else {
                result.add(response);
            }
        }
        return result;
    }

    /** 내가 한 신고 내역 (최근 것부터) */
    @Transactional(readOnly = true)
    public List<MyReportResponse> getMyReports(String email) {
        User reporter = userRepository.getByEmail(email);
        List<MyReportResponse> result = new ArrayList<>();
        for (Report report : reportRepository.findByReporterIdOrderByIdDesc(reporter.getId(), LIST_LIMIT)) {
            Long bookId = null;
            String title = null;
            String excerpt = null;
            String author = null;
            Long authorId = null;
            if (report.getTargetType() == ReportTargetType.BOOK) {
                Book book = bookRepository.findById(report.getTargetId()).orElse(null);
                if (book != null) {
                    bookId = book.getId();
                    title = book.getTitle();
                    author = book.getAuthor();
                    authorId = book.getPublishedBy();
                }
            } else {
                Review review = reviewRepository.findById(report.getTargetId()).orElse(null);
                if (review != null) {
                    bookId = review.getBook().getId();
                    title = review.getBook().getTitle();
                    excerpt = excerpt(review.getContent());
                    author = review.getUser().getNickname();
                    authorId = review.getUser().getId();
                }
            }
            result.add(new MyReportResponse(report.getId(), report.getTargetType().name(), bookId, title, excerpt,
                    author, authorId, report.getReason().name(), report.getStatus().name(),
                    report.getCreatedAt().toLocalDate().toString()));
        }
        return result;
    }

    /** 신고 처리 완료 (관리자) — 같은 대상에 들어온 다른 신고도 함께 닫고, 가려졌던 책은 다시 보이게 한다 */
    public void resolve(Long reportId) {
        Report report = reportRepository.findById(reportId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "신고를 찾을 수 없습니다. id=" + reportId));
        report.resolve();
        reportRepository.findByTargetTypeAndTargetIdAndStatus(
                report.getTargetType(), report.getTargetId(), ReportStatus.OPEN).forEach(Report::resolve);
        if (report.getTargetType() == ReportTargetType.BOOK) {
            bookRepository.setReportHidden(report.getTargetId(), false);
        }
    }

    /** @return 대상이 지워졌으면 null */
    private ReportResponse toResponse(Report report) {
        Long bookId;
        String title;
        String excerpt = null;
        String author;
        boolean hidden = false;
        if (report.getTargetType() == ReportTargetType.BOOK) {
            Book book = bookRepository.findById(report.getTargetId()).orElse(null);
            if (book == null) return null;
            bookId = book.getId();
            title = book.getTitle();
            author = book.getAuthor();
            hidden = book.isReportHidden();
        } else {
            Review review = reviewRepository.findById(report.getTargetId()).orElse(null);
            if (review == null) return null;
            bookId = review.getBook().getId();
            title = review.getBook().getTitle();
            excerpt = excerpt(review.getContent());
            author = review.getUser().getNickname();
        }
        String reporter = userRepository.findById(report.getReporterId()).map(User::getNickname).orElse(null);
        long reportCount = reportRepository.countByTargetTypeAndTargetIdAndStatus(
                report.getTargetType(), report.getTargetId(), ReportStatus.OPEN);
        return new ReportResponse(report.getId(), report.getTargetType().name(), report.getTargetId(), bookId,
                title, excerpt, author, report.getReason().name(), report.getDetail(), reporter,
                reportCount, hidden, report.getCreatedAt().toLocalDate().toString());
    }

    private static String excerpt(String text) {
        if (text == null) return "";
        return text.length() <= EXCERPT_LENGTH ? text : text.substring(0, EXCERPT_LENGTH) + "…";
    }
}
