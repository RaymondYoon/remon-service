package com.remon.book.service;

import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.book.dto.GenerateBookRequest;
import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.follow.repository.FollowRepository;
import com.remon.lemon.service.LemonService;
import com.remon.notification.repository.NotificationRepository;
import com.remon.library.repository.UserBookRepository;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.Spy;
import com.remon.config.BusinessTime;
import java.time.Clock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.PageRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookServiceTest {

    @Mock private BookRepository bookRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private UserRepository userRepository;
    @Mock private UserBookRepository userBookRepository;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private FollowRepository followRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private LemonService lemonService;
    @Mock private com.remon.like.BookLikeRepository bookLikeRepository;
    @Mock private com.remon.block.UserBlockRepository userBlockRepository;
    @Mock private com.remon.trending.TrendingService trendingService;

    @Spy private BusinessTime businessTime = new BusinessTime(Clock.systemDefaultZone(), "Asia/Seoul");
    @Spy private ViewCountGuard viewCountGuard = new ViewCountGuard(24);
    @Spy private GenerationProgressHub progressHub = new GenerationProgressHub();

    private BookService bookService;

    @org.junit.jupiter.api.BeforeEach
    void setUp() {
        bookService = new BookService(bookRepository, userRepository, userBookRepository, eventPublisher,
                followRepository, reviewRepository, notificationRepository, lemonService, null,
                businessTime, viewCountGuard, progressHub, bookLikeRepository, userBlockRepository, trendingService,
                new BookSummaryAssembler(bookRepository, userRepository, reviewRepository));
    }

    @Test
    @DisplayName("getBooksCursor - 작가 없는 책(관리자 직접 등록)이 섞여 있어도 목록이 정상 반환된다 (기존: NPE 500)")
    void getBooksCursor_작가없는책_포함() {
        Book adminBook = Book.builder().id(2L).title("관리자 등록").status(BookStatus.DONE).build();
        Book userBook = Book.builder().id(1L).title("사용자 생성").status(BookStatus.DONE).publishedBy(7L).build();
        when(bookRepository.findBooksWithCursor(any(), any(), any(), any())).thenReturn(List.of(adminBook, userBook));
        when(reviewRepository.findAverageRatingsByBookIds(any())).thenReturn(List.of());

        var res = bookService.getBooksCursor(null, null, 12, "latest", null);

        assertThat(res.books()).hasSize(2);
    }

    @Test
    @DisplayName("getBooksCursor - 내가 숨긴 작가의 책은 빠지고, 커서는 빼기 전 목록 기준으로 이어진다")
    void getBooksCursor_숨긴작가_제외() {
        Book hidden = Book.builder().id(3L).title("숨긴 작가의 책").status(BookStatus.DONE).publishedBy(9L).build();
        Book shown = Book.builder().id(2L).title("보이는 책").status(BookStatus.DONE).publishedBy(7L).build();
        when(bookRepository.findBooksWithCursor(any(), any(), any(), any())).thenReturn(List.of(hidden, shown));
        when(reviewRepository.findAverageRatingsByBookIds(any())).thenReturn(List.of());
        User viewer = User.builder().id(1L).email("me@test.com").build();
        when(userRepository.findByEmail("me@test.com")).thenReturn(java.util.Optional.of(viewer));
        when(userBlockRepository.findBlockedIds(1L)).thenReturn(List.of(9L));

        var res = bookService.getBooksCursor(null, null, 2, "latest", "me@test.com");

        assertThat(res.books()).extracting("id").containsExactly(2L);
        assertThat(res.hasMore()).isTrue();
        assertThat(res.nextCursor()).isEqualTo(2L);
    }

    @Test
    @DisplayName("목록 - 이어 쓴 책에는 앞 편 제목이 붙는다")
    void getBooksCursor_앞편제목() {
        Book sequel = Book.builder().id(5L).title("차가운 온도").status(BookStatus.DONE).parentBookId(4L).build();
        when(bookRepository.findBooksWithCursor(any(), any(), any(), any())).thenReturn(List.of(sequel));
        when(reviewRepository.findAverageRatingsByBookIds(any())).thenReturn(List.of());
        when(bookRepository.findListedTitles(any(), any())).thenReturn(List.<Object[]>of(new Object[]{4L, "테이블 아래의 온도"}));

        var res = bookService.getBooksCursor(null, null, 12, "latest", null);

        assertThat(res.books().get(0).getParentTitle()).isEqualTo("테이블 아래의 온도");
    }

    @Test
    @DisplayName("getBooksCursor - 평점순은 받은 개수를 커서로 다음 쪽을 조회하고, 쪽이 덜 차면 끝난다")
    void getBooksCursor_평점순_다음쪽() {
        Book a = Book.builder().id(5L).title("가").status(BookStatus.DONE).build();
        Book b = Book.builder().id(4L).title("나").status(BookStatus.DONE).build();
        Book c = Book.builder().id(3L).title("다").status(BookStatus.DONE).build();
        when(bookRepository.findBooksSortedByRating(any(), any(), eq(PageRequest.of(0, 2)))).thenReturn(List.of(a, b));
        when(bookRepository.findBooksSortedByRating(any(), any(), eq(PageRequest.of(1, 2)))).thenReturn(List.of(c));
        when(reviewRepository.findAverageRatingsByBookIds(any())).thenReturn(List.of());

        var first = bookService.getBooksCursor(null, null, 2, "rating", null);
        assertThat(first.hasMore()).isTrue();
        assertThat(first.nextCursor()).isEqualTo(2L);

        var second = bookService.getBooksCursor(null, first.nextCursor(), 2, "rating", null);
        assertThat(second.books()).hasSize(1);
        assertThat(second.hasMore()).isFalse();
        assertThat(second.nextCursor()).isNull();
    }

    @Test
    @DisplayName("generateBook - 레몬 차감 후 PENDING 책을 저장하고, 생성은 이벤트로만 요청한다 (커밋 후 시작)")
    void generateBook_이벤트_발행() {
        User user = User.builder().id(7L).email("a@b.c").nickname("작가").role(Role.USER).build();
        when(userRepository.getByEmail("a@b.c")).thenReturn(user);
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> {
            Book b = inv.getArgument(0);
            ReflectionTestUtils.setField(b, "id", 42L);
            return b;
        });

        GenerateBookRequest request = new GenerateBookRequest();
        ReflectionTestUtils.setField(request, "keywords", List.of("우주"));
        ReflectionTestUtils.setField(request, "genre", "SF");
        ReflectionTestUtils.setField(request, "tone", List.of("WARM"));

        bookService.generateBook(request, "a@b.c");

        verify(lemonService).consumeLemon("a@b.c");
        ArgumentCaptor<Book> saved = ArgumentCaptor.forClass(Book.class);
        verify(bookRepository).save(saved.capture());
        assertThat(saved.getValue().getStatus()).isEqualTo(BookStatus.PENDING);

        ArgumentCaptor<BookGenerationRequestedEvent> event = ArgumentCaptor.forClass(BookGenerationRequestedEvent.class);
        verify(eventPublisher).publishEvent(event.capture());
        assertThat(event.getValue().bookId()).isEqualTo(42L);
        assertThat(event.getValue().prompt().keywords()).containsExactly("우주");
        // 문체를 보내지 않으면 담백한 소설
        assertThat(saved.getValue().getStyle()).isEqualTo("PLAIN");
        assertThat(event.getValue().prompt().isPlain()).isTrue();
    }

    private static GenerateBookRequest sequelRequest(Long parentId) {
        GenerateBookRequest request = new GenerateBookRequest();
        ReflectionTestUtils.setField(request, "keywords", List.of("우주"));
        ReflectionTestUtils.setField(request, "genre", "SF");
        ReflectionTestUtils.setField(request, "tone", List.of("WARM"));
        ReflectionTestUtils.setField(request, "parentBookId", parentId);
        return request;
    }

    @Test
    @DisplayName("generateBook - 이어 쓰기: 앞 편 본문을 프롬프트에 싣고 parentBookId 를 저장한다 (남의 공개 책도 가능)")
    void generateBook_이어쓰기() {
        User user = User.builder().id(7L).email("a@b.c").nickname("작가").role(Role.USER).build();
        Book parent = Book.builder().id(10L).title("1편").content("앞 편 본문").publishedBy(99L)
                .status(BookStatus.DONE).isPublic(true).build();
        when(userRepository.getByEmail("a@b.c")).thenReturn(user);
        when(bookRepository.findById(10L)).thenReturn(Optional.of(parent));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        bookService.generateBook(sequelRequest(10L), "a@b.c");

        ArgumentCaptor<Book> saved = ArgumentCaptor.forClass(Book.class);
        verify(bookRepository).save(saved.capture());
        assertThat(saved.getValue().getParentBookId()).isEqualTo(10L);
        ArgumentCaptor<BookGenerationRequestedEvent> event = ArgumentCaptor.forClass(BookGenerationRequestedEvent.class);
        verify(eventPublisher).publishEvent(event.capture());
        assertThat(event.getValue().prompt().isSequel()).isTrue();
        assertThat(event.getValue().prompt().previousContent()).isEqualTo("앞 편 본문");
    }

    @Test
    @DisplayName("generateBook - 이어 쓰기: 장르는 요청 값이 아니라 앞 편의 장르를 쓴다")
    void generateBook_이어쓰기_장르_고정() {
        User user = User.builder().id(7L).email("a@b.c").nickname("작가").role(Role.USER).build();
        Book parent = Book.builder().id(10L).title("1편").content("앞 편 본문").genre("로맨스").publishedBy(99L)
                .status(BookStatus.DONE).isPublic(true).build();
        when(userRepository.getByEmail("a@b.c")).thenReturn(user);
        when(bookRepository.findById(10L)).thenReturn(Optional.of(parent));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        bookService.generateBook(sequelRequest(10L), "a@b.c"); // 요청은 SF

        ArgumentCaptor<Book> saved = ArgumentCaptor.forClass(Book.class);
        verify(bookRepository).save(saved.capture());
        assertThat(saved.getValue().getGenre()).isEqualTo("로맨스");
        ArgumentCaptor<BookGenerationRequestedEvent> event = ArgumentCaptor.forClass(BookGenerationRequestedEvent.class);
        verify(eventPublisher).publishEvent(event.capture());
        assertThat(event.getValue().prompt().genre()).isEqualTo("로맨스");
        assertThat(event.getValue().prompt().isSequel()).isTrue();
        // 문체를 고르기 전에 만든 앞 편(style NULL)은 예전 방식으로 이어 쓴다
        assertThat(saved.getValue().getStyle()).isEqualTo("LIVELY");
        assertThat(event.getValue().prompt().isPlain()).isFalse();
    }

    @Test
    @DisplayName("generateBook - 이어 쓰기: 남의 비공개 책은 이어 쓸 수 없고 레몬도 쓰지 않는다")
    void generateBook_이어쓰기_비공개_거부() {
        User user = User.builder().id(7L).email("a@b.c").nickname("작가").role(Role.USER).build();
        Book parent = Book.builder().id(10L).title("1편").content("비밀 본문").publishedBy(99L)
                .status(BookStatus.DONE).isPublic(false).build();
        when(userRepository.getByEmail("a@b.c")).thenReturn(user);
        when(bookRepository.findById(10L)).thenReturn(Optional.of(parent));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> bookService.generateBook(sequelRequest(10L), "a@b.c"))
                .isInstanceOf(IllegalStateException.class);
        verify(lemonService, org.mockito.Mockito.never()).consumeLemon(any());
        verify(bookRepository, org.mockito.Mockito.never()).save(any(Book.class));
    }

    @Test
    @DisplayName("getBookById - 아직 쓰는 중인 책·비공개 책은 만든 사람에게만 보인다")
    void getBookById_미완성_비공개는_본인만() {
        User owner = User.builder().id(7L).email("a@b.c").nickname("작가").role(Role.USER).build();
        User other = User.builder().id(8L).email("x@y.z").nickname("남").role(Role.USER).build();
        Book writing = Book.builder().id(50L).title("쓰는 중").publishedBy(7L).isAiGenerated(true)
                .isPublic(true).status(BookStatus.GENERATING).build();
        Book hidden = Book.builder().id(51L).title("비공개").publishedBy(7L).isAiGenerated(true)
                .isPublic(false).status(BookStatus.DONE).build();
        when(bookRepository.findById(50L)).thenReturn(Optional.of(writing));
        when(bookRepository.findById(51L)).thenReturn(Optional.of(hidden));
        when(userRepository.findByEmail("a@b.c")).thenReturn(Optional.of(owner));
        when(userRepository.findByEmail("x@y.z")).thenReturn(Optional.of(other));
        when(userRepository.findById(7L)).thenReturn(Optional.of(owner));

        assertThat(bookService.getBookById(50L, "u:a@b.c").getId()).isEqualTo(50L);
        assertThat(bookService.getBookById(51L, "u:a@b.c").getId()).isEqualTo(51L);
        for (Long id : List.of(50L, 51L)) {
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> bookService.getBookById(id, "u:x@y.z"))
                    .isInstanceOf(com.remon.exception.BookNotFoundException.class);
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> bookService.getBookById(id, "ip:1.2.3.4"))
                    .isInstanceOf(com.remon.exception.BookNotFoundException.class);
        }
    }

    @Test
    @DisplayName("getBookStatus - 생성 중인 책의 상태는 만든 사람만 본다")
    void getBookStatus_본인만() {
        User other = User.builder().id(8L).email("x@y.z").nickname("남").role(Role.USER).build();
        Book writing = Book.builder().id(50L).publishedBy(7L).isAiGenerated(true).status(BookStatus.GENERATING).build();
        when(bookRepository.findById(50L)).thenReturn(Optional.of(writing));
        when(userRepository.getByEmail("x@y.z")).thenReturn(other);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> bookService.getBookStatus(50L, "x@y.z"))
                .isInstanceOf(com.remon.exception.BusinessException.class);
    }

    @Test
    @DisplayName("deleteMyBook - 리뷰·서재·알림을 함께 지우고 표지 정리 이벤트를 발행한다")
    void deleteMyBook_연관데이터_정리() {
        User owner = User.builder().id(7L).email("a@b.c").role(Role.USER).build();
        Book book = Book.builder().id(42L).publishedBy(7L).coverImageUrl("https://res.cloudinary.com/x/image/upload/book-42.png").build();
        when(userRepository.getByEmail("a@b.c")).thenReturn(owner);
        when(bookRepository.findById(42L)).thenReturn(Optional.of(book));

        bookService.deleteMyBook("a@b.c", 42L);

        verify(reviewRepository).deleteByBookId(42L);
        verify(userBookRepository).deleteByBookId(42L);
        verify(notificationRepository).deleteByBookId(42L);
        verify(bookRepository).delete(book);
        verify(eventPublisher).publishEvent(new BookDeletedEvent(42L, book.getCoverImageUrl()));
    }

    @Test
    @DisplayName("updateMyBook - 보낸 값만 바꾸고, 남의 책·미완성 책은 막는다")
    void updateMyBook() {
        User owner = User.builder().id(7L).email("a@b.c").role(Role.USER).build();
        User other = User.builder().id(8L).email("x@y.z").role(Role.USER).build();
        Book book = Book.builder().id(42L).title("옛 제목").content("옛 본문").publishedBy(7L)
                .isAiGenerated(true).status(BookStatus.DONE).build();
        Book writing = Book.builder().id(43L).publishedBy(7L).isAiGenerated(true).status(BookStatus.GENERATING).build();
        when(userRepository.getByEmail("a@b.c")).thenReturn(owner);
        when(userRepository.getByEmail("x@y.z")).thenReturn(other);
        when(bookRepository.findById(42L)).thenReturn(Optional.of(book));
        when(bookRepository.findById(43L)).thenReturn(Optional.of(writing));

        var res = bookService.updateMyBook("a@b.c", 42L, new com.remon.book.dto.UpdateBookRequest("  새 제목 ", null, false));

        assertThat(res.getTitle()).isEqualTo("새 제목");
        assertThat(book.getContent()).isEqualTo("옛 본문");
        assertThat(book.isPublic()).isFalse();

        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> bookService.updateMyBook("x@y.z", 42L, new com.remon.book.dto.UpdateBookRequest("남의 것", null, null)))
                .isInstanceOf(BusinessException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> bookService.updateMyBook("a@b.c", 43L, new com.remon.book.dto.UpdateBookRequest("아직", null, null)))
                .isInstanceOf(IllegalStateException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> bookService.updateMyBook("a@b.c", 42L, new com.remon.book.dto.UpdateBookRequest("   ", null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("getSeries - 첫 편부터 순서대로, 비공개 앞 편에서 끊긴다")
    void getSeries() {
        Book hidden = Book.builder().id(1L).title("0편").isAiGenerated(true).status(BookStatus.DONE).isPublic(false).build();
        Book first = Book.builder().id(2L).title("1편").isAiGenerated(true).status(BookStatus.DONE).parentBookId(1L).build();
        Book second = Book.builder().id(3L).title("2편").isAiGenerated(true).status(BookStatus.DONE).parentBookId(2L).build();
        Book third = Book.builder().id(4L).title("3편").isAiGenerated(true).status(BookStatus.DONE).parentBookId(3L).build();
        when(bookRepository.findById(1L)).thenReturn(Optional.of(hidden));
        when(bookRepository.findById(2L)).thenReturn(Optional.of(first));
        when(bookRepository.findById(3L)).thenReturn(Optional.of(second));
        when(bookRepository.findById(4L)).thenReturn(Optional.of(third));
        when(reviewRepository.findAverageRatingsByBookIds(any())).thenReturn(List.of());

        assertThat(bookService.getSeries(4L)).extracting("title").containsExactly("1편", "2편", "3편");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> bookService.getSeries(1L))
                .isInstanceOf(com.remon.exception.BookNotFoundException.class);
    }

    @Test
    @DisplayName("getFullSeries - 가운데 편에서 열어도 첫 편부터 모든 편을 편수와 함께 주고, 숨긴 작가의 갈래는 뺀다")
    void getFullSeries() {
        Book first = Book.builder().id(2L).title("1편").isAiGenerated(true).status(BookStatus.DONE).publishedBy(7L).build();
        Book second = Book.builder().id(3L).title("2편").isAiGenerated(true).status(BookStatus.DONE).publishedBy(7L).parentBookId(2L).build();
        Book branch = Book.builder().id(5L).title("2편 다른 갈래").isAiGenerated(true).status(BookStatus.DONE).publishedBy(8L).parentBookId(2L).build();
        Book blockedBranch = Book.builder().id(6L).title("숨긴 작가의 2편").isAiGenerated(true).status(BookStatus.DONE).publishedBy(9L).parentBookId(2L).build();
        Book third = Book.builder().id(4L).title("3편").isAiGenerated(true).status(BookStatus.DONE).publishedBy(7L).parentBookId(3L).build();
        when(bookRepository.findById(3L)).thenReturn(Optional.of(second));
        when(bookRepository.findById(2L)).thenReturn(Optional.of(first));
        when(bookRepository.findSequelsOf(eq(List.of(2L)), any(), any())).thenReturn(List.of(second, branch, blockedBranch));
        when(bookRepository.findSequelsOf(eq(List.of(3L, 5L)), any(), any())).thenReturn(List.of(third));
        when(bookRepository.findSequelsOf(eq(List.of(4L)), any(), any())).thenReturn(List.of());
        when(reviewRepository.findAverageRatingsByBookIds(any())).thenReturn(List.of());
        User viewer = User.builder().id(1L).email("me@test.com").build();
        when(userRepository.findByEmail("me@test.com")).thenReturn(Optional.of(viewer));
        when(userBlockRepository.findBlockedIds(1L)).thenReturn(List.of(9L));

        var series = bookService.getFullSeries(3L, "me@test.com");

        assertThat(series).extracting("title").containsExactly("1편", "2편", "2편 다른 갈래", "3편");
        assertThat(series).extracting("episode").containsExactly(1, 2, 2, 3);
    }

    @Test
    @DisplayName("deleteMyBook - 남의 책은 삭제할 수 없다")
    void deleteMyBook_권한_없음() {
        User other = User.builder().id(8L).email("x@y.z").role(Role.USER).build();
        Book book = Book.builder().id(42L).publishedBy(7L).build();
        when(userRepository.getByEmail("x@y.z")).thenReturn(other);
        when(bookRepository.findById(42L)).thenReturn(Optional.of(book));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> bookService.deleteMyBook("x@y.z", 42L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.ACCESS_DENIED);
        verify(bookRepository, never()).delete(any());
    }
}
