package com.remon.report;

import com.remon.book.entity.Book;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BookNotFoundException;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Limit;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    private static final String EMAIL = "reader@test.com";

    @Mock private ReportRepository reportRepository;
    @Mock private BookRepository bookRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private UserRepository userRepository;
    @InjectMocks private ReportService reportService;

    private void givenReporter() {
        when(userRepository.getByEmail(EMAIL))
                .thenReturn(User.builder().id(7L).email(EMAIL).nickname("독자").provider("local").role(Role.USER).build());
    }

    @Test
    @DisplayName("책을 신고하면 처리 전 상태로 저장된다")
    void reportBook() {
        givenReporter();
        when(bookRepository.findById(1L)).thenReturn(Optional.of(Book.builder().id(1L).title("책").author("작가").build()));

        reportService.report(EMAIL, new ReportRequest(ReportTargetType.BOOK, 1L, ReportReason.SPAM, "  도배  "));

        var captor = org.mockito.ArgumentCaptor.forClass(Report.class);
        verify(reportRepository).save(captor.capture());
        assertThat(captor.getValue().getStatus()).isEqualTo(ReportStatus.OPEN);
        assertThat(captor.getValue().getDetail()).isEqualTo("도배");
        assertThat(captor.getValue().getReporterId()).isEqualTo(7L);
    }

    @Test
    @DisplayName("같은 대상을 두 번 신고할 수 없고, 없는 책은 신고할 수 없다")
    void rejectsDuplicateAndMissingTarget() {
        givenReporter();
        when(bookRepository.findById(1L)).thenReturn(Optional.of(Book.builder().id(1L).title("책").author("작가").build()));
        when(reportRepository.existsByReporterIdAndTargetTypeAndTargetId(7L, ReportTargetType.BOOK, 1L))
                .thenReturn(true);
        assertThatThrownBy(() -> reportService.report(EMAIL,
                new ReportRequest(ReportTargetType.BOOK, 1L, ReportReason.SPAM, null)))
                .isInstanceOf(IllegalStateException.class);

        when(bookRepository.findById(2L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> reportService.report(EMAIL,
                new ReportRequest(ReportTargetType.BOOK, 2L, ReportReason.SPAM, null)))
                .isInstanceOf(BookNotFoundException.class);
        verify(reportRepository, never()).save(any());
    }

    @Test
    @DisplayName("처리 전 신고가 3건 쌓인 책은 목록에서 가리고, 2건까지는 그대로 둔다")
    void autoHidesAfterThreeReports() {
        givenReporter();
        when(bookRepository.findById(1L)).thenReturn(Optional.of(Book.builder().id(1L).title("책").author("작가").build()));
        // 가입한 지 하루가 안 된 계정의 신고는 이 수에 들어가지 않는다 (ReportRepository.countByEstablishedReporters)
        when(reportRepository.countByEstablishedReporters(eq(ReportTargetType.BOOK), eq(1L), eq(ReportStatus.OPEN), any()))
                .thenReturn(2L);
        reportService.report(EMAIL, new ReportRequest(ReportTargetType.BOOK, 1L, ReportReason.SPAM, null));
        verify(bookRepository, never()).setReportHidden(1L, true);

        when(reportRepository.countByEstablishedReporters(eq(ReportTargetType.BOOK), eq(1L), eq(ReportStatus.OPEN), any()))
                .thenReturn(3L);
        reportService.report(EMAIL, new ReportRequest(ReportTargetType.BOOK, 1L, ReportReason.SPAM, null));
        verify(bookRepository).setReportHidden(1L, true);
    }

    @Test
    @DisplayName("하루에 20건을 넘겨 신고할 수 없다")
    void dailyCap() {
        givenReporter();
        when(bookRepository.findById(1L)).thenReturn(Optional.of(Book.builder().id(1L).title("책").author("작가").build()));
        when(reportRepository.countByReporterIdAndCreatedAtGreaterThanEqual(eq(7L), any())).thenReturn(20L);

        assertThatThrownBy(() -> reportService.report(EMAIL,
                new ReportRequest(ReportTargetType.BOOK, 1L, ReportReason.SPAM, null)))
                .isInstanceOf(com.remon.exception.BusinessException.class);
        verify(reportRepository, never()).save(any());
    }

    @Test
    @DisplayName("목록에서 대상이 지워진 신고는 처리된 것으로 바꾸고 뺀다")
    void listSkipsDeletedTargets() {
        Report alive = new Report(7L, ReportTargetType.BOOK, 1L, ReportReason.HATE, null);
        Report gone = new Report(7L, ReportTargetType.BOOK, 2L, ReportReason.SPAM, null);
        when(reportRepository.findByStatusOrderByIdDesc(eq(ReportStatus.OPEN), any(Limit.class)))
                .thenReturn(List.of(alive, gone));
        when(bookRepository.findById(1L)).thenReturn(Optional.of(Book.builder().id(1L).title("책").author("작가").build()));
        when(bookRepository.findById(2L)).thenReturn(Optional.empty());
        when(userRepository.findById(7L)).thenReturn(Optional.empty());

        List<ReportResponse> result = reportService.getOpenReports();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).targetTitle()).isEqualTo("책");
        assertThat(gone.getStatus()).isEqualTo(ReportStatus.RESOLVED);
        assertThat(alive.getStatus()).isEqualTo(ReportStatus.OPEN);
    }

    @Test
    @DisplayName("처리하면 같은 대상의 다른 신고도 함께 닫힌다")
    void resolveClosesSameTarget() {
        Report first = new Report(7L, ReportTargetType.BOOK, 1L, ReportReason.HATE, null);
        Report second = new Report(8L, ReportTargetType.BOOK, 1L, ReportReason.SPAM, null);
        when(reportRepository.findById(10L)).thenReturn(Optional.of(first));
        when(reportRepository.findByTargetTypeAndTargetIdAndStatus(ReportTargetType.BOOK, 1L, ReportStatus.OPEN))
                .thenReturn(List.of(second));

        reportService.resolve(10L);

        assertThat(first.getStatus()).isEqualTo(ReportStatus.RESOLVED);
        assertThat(second.getStatus()).isEqualTo(ReportStatus.RESOLVED);
        // 문제 없다고 처리하면 가려졌던 책이 다시 보인다
        verify(bookRepository).setReportHidden(1L, false);
    }
}
