package com.remon.book.service;

import com.remon.exception.BookNotFoundException;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.book.ai.StoryPrompt;
import com.remon.config.BusinessTime;
import com.remon.book.dto.BookRequest;
import com.remon.book.dto.BookCursorResponse;
import com.remon.book.dto.BookResponse;
import com.remon.book.dto.BookStatusResponse;
import com.remon.book.dto.BookSummaryResponse;
import com.remon.book.dto.GenerateBookRequest;
import com.remon.book.dto.UpdateBookRequest;
import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.block.UserBlockRepository;
import com.remon.follow.repository.FollowRepository;
import com.remon.lemon.service.LemonService;
import com.remon.like.BookLikeRepository;
import com.remon.library.entity.ReadingStatus;
import com.remon.library.repository.UserBookRepository;
import com.remon.notification.repository.NotificationRepository;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional
public class BookService {
    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final UserBookRepository userBookRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final FollowRepository followRepository;
    private final ReviewRepository reviewRepository;
    private final NotificationRepository notificationRepository;
    private final LemonService lemonService;
    private final BookGenerationTask bookGenerationTask;
    private final BusinessTime businessTime;
    private final ViewCountGuard viewCountGuard;
    private final GenerationProgressHub progressHub;
    private final BookLikeRepository bookLikeRepository;
    private final UserBlockRepository userBlockRepository;
    private final com.remon.trending.TrendingService trendingService;

    public BookService(BookRepository bookRepository,
                       UserRepository userRepository, UserBookRepository userBookRepository,
                       ApplicationEventPublisher eventPublisher, FollowRepository followRepository,
                       ReviewRepository reviewRepository, NotificationRepository notificationRepository,
                       LemonService lemonService, BookGenerationTask bookGenerationTask,
                       BusinessTime businessTime, ViewCountGuard viewCountGuard,
                       GenerationProgressHub progressHub, BookLikeRepository bookLikeRepository,
                       UserBlockRepository userBlockRepository,
                       com.remon.trending.TrendingService trendingService) {
        this.bookRepository         = bookRepository;
        this.userRepository         = userRepository;
        this.userBookRepository     = userBookRepository;
        this.eventPublisher         = eventPublisher;
        this.followRepository       = followRepository;
        this.reviewRepository       = reviewRepository;
        this.notificationRepository = notificationRepository;
        this.lemonService           = lemonService;
        this.bookGenerationTask     = bookGenerationTask;
        this.businessTime           = businessTime;
        this.viewCountGuard         = viewCountGuard;
        this.progressHub            = progressHub;
        this.bookLikeRepository     = bookLikeRepository;
        this.userBlockRepository    = userBlockRepository;
        this.trendingService        = trendingService;
    }

    public BookResponse createBook(BookRequest request){
        Book book = Book.builder()
                .title(request.getTitle())
                .author(request.getAuthor())
                .isbn(request.getIsbn())
                .publishedDate(request.getPublishedDate() != null ? request.getPublishedDate() : businessTime.today())
                .price(request.getPrice())
                .description(request.getDescription())
                // isAiGenerated 기본값 false (@Builder.Default)
                // content, genre, tone 은 수동 등록 시 null
                .build();
        Book savedBook = bookRepository.save(book);
        return buildResponse(savedBook, null);
    }

    public BookResponse generateBook(GenerateBookRequest request, String email) {
        if (request.getKeywords() == null || request.getKeywords().isEmpty()) {
            throw new IllegalArgumentException("키워드를 1개 이상 입력해주세요.");
        }

        // 이어 쓰기: 앞 편은 완성된 공개 책(또는 내 책)이어야 한다 — 레몬을 쓰기 전에 확인
        Book parent = null;
        if (request.getParentBookId() != null) {
            parent = bookRepository.findById(request.getParentBookId())
                    .orElseThrow(() -> new BookNotFoundException(request.getParentBookId()));
            Long requesterId = userRepository.getByEmail(email).getId();
            boolean readable = parent.isPublic() || requesterId.equals(parent.getPublishedBy());
            if (parent.getStatus() != BookStatus.DONE || !readable
                    || parent.getContent() == null || parent.getContent().isBlank()) {
                throw new IllegalStateException("이어 쓸 수 없는 책입니다.");
            }
        }

        // 이어 쓰기는 앞 편의 장르를 그대로 쓴다 (시리즈가 한 장르로 이어지게 — 요청 값은 무시)
        String genre = (parent != null && parent.getGenre() != null && !parent.getGenre().isBlank())
                ? parent.getGenre() : request.getGenre();

        lemonService.consumeLemon(email);

        User user = userRepository.getByEmail(email);
        String author = (user.getNickname() != null && !user.getNickname().isBlank())
                ? user.getNickname() : "Remon AI";

        Book book = Book.builder()
                .title("생성 중...")
                .author(author)
                .description("키워드: " + String.join(", ", request.getKeywords()))
                .isAiGenerated(true)
                .genre(genre)
                .tone(request.getTone() != null ? String.join(", ", request.getTone()) : null)
                .publishedDate(businessTime.today())
                .price(0.0)
                .publishedBy(user.getId())
                .parentBookId(parent != null ? parent.getId() : null)
                .status(BookStatus.PENDING)
                .build();

        Book savedBook = bookRepository.save(book);
        // 실제 생성은 트랜잭션 커밋 후 BookGenerationTask 가 시작한다 (AFTER_COMMIT)
        StoryPrompt prompt = StoryPrompt.from(request);
        if (parent != null) prompt = prompt.withGenre(genre).withPrevious(parent.getTitle(), parent.getContent());
        eventPublisher.publishEvent(new BookGenerationRequestedEvent(savedBook.getId(), prompt));
        return buildResponse(savedBook, null);
    }

    /** 페이지 없이 통째로 주는 목록의 최대 개수 — 요청 한 번에 DB 전체를 읽지 않게 한다 (최신 것부터) */
    private static final Limit LIST_LIMIT = Limit.of(200);
    private static final Limit SEQUEL_LIMIT = Limit.of(50);
    /** 시리즈를 거슬러 올라가는 최대 편수 */
    private static final int MAX_SERIES_DEPTH = 30;

    /** 로그인한 열람자 식별 값의 머리말 — BookController.viewerKey 와 같은 값 */
    public static final String VIEWER_USER_PREFIX = "u:";

    @Transactional(readOnly = true)
    public BookStatusResponse getBookStatus(Long id, String email) {
        Book book = bookRepository.findById(id)
                .orElseThrow(() -> new BookNotFoundException(id));
        // 생성 중인 책의 상태는 만든 사람만 본다. 남의 비공개 책은 없는 책처럼 응답한다
        Long viewerId = userRepository.getByEmail(email).getId();
        if (book.getStatus() != null && book.getStatus() != BookStatus.DONE && !viewerId.equals(book.getPublishedBy())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "본인이 만든 책만 볼 수 있습니다.");
        }
        if (!book.isReadableBy(viewerId)) {
            throw new BookNotFoundException(id);
        }
        BookStatus status = book.getStatus() != null ? book.getStatus() : BookStatus.DONE;
        String step = switch (status) {
            case DONE -> "DONE";
            case FAILED -> "FAILED";
            // 본문이 저장됐으면 표지 생성 단계
            case GENERATING -> (book.getContent() != null && !book.getContent().isBlank()) ? "IMAGE" : "TEXT";
            case PENDING -> "TEXT";
        };
        return new BookStatusResponse(status.name(), step);
    }

    /**
     * 생성 진행 상황 실시간 구독 (SSE) — 본인이 요청한 책만.
     * 구독을 먼저 등록한 뒤 DB 상태를 확인하므로, 그 사이에 생성이 끝나도 완료 신호를 놓치지 않는다.
     */
    @Transactional(readOnly = true)
    public SseEmitter subscribeGeneration(Long id, String email) {
        User user = userRepository.getByEmail(email);
        if (!user.getId().equals(bookRepository.findPublisherId(id).orElseThrow(() -> new BookNotFoundException(id)))) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "본인이 만든 책만 볼 수 있습니다.");
        }
        SseEmitter emitter = progressHub.subscribe(id);
        BookStatus status = bookRepository.findStatusById(id).orElse(BookStatus.DONE);
        if (status == BookStatus.DONE) {
            progressHub.complete(id, GenerationProgressHub.EVENT_DONE);
        } else if (status == BookStatus.FAILED) {
            progressHub.complete(id, GenerationProgressHub.EVENT_FAILED);
        }
        return emitter;
    }

    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getMyBooks(String email) {
        User user = userRepository.getByEmail(email);
        List<Book> books = bookRepository.findMyGeneratedBooks(user.getId(), LIST_LIMIT);
        return toSummaries(books, false, readerCounts(books, user.getId()));
    }

    /** 책 id → [읽기 시작한 사람 수(다 읽은 사람 포함), 다 읽은 사람 수] — 작가 본인은 세지 않는다 */
    private Map<Long, long[]> readerCounts(List<Book> books, Long authorId) {
        Map<Long, long[]> counts = new HashMap<>();
        if (books.isEmpty()) return counts;
        List<Long> ids = books.stream().map(Book::getId).toList();
        for (Object[] row : userBookRepository.countReadersByBookIds(
                ids, authorId, Set.of(ReadingStatus.READING, ReadingStatus.DONE))) {
            long[] count = counts.computeIfAbsent((Long) row[0], id -> new long[2]);
            long people = ((Number) row[2]).longValue();
            count[0] += people;
            if (row[1] == ReadingStatus.DONE) count[1] += people;
        }
        return counts;
    }

    /** 본인이 만든 책 삭제 */
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    public void deleteMyBook(String email, Long bookId) {
        User user = userRepository.getByEmail(email);
        Book book = bookRepository.findById(bookId)
                .orElseThrow(() -> new BookNotFoundException(bookId));
        if (!user.getId().equals(book.getPublishedBy())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "삭제 권한이 없습니다.");
        }
        deleteWithRelations(book);
    }

    /** 관리자 삭제 — 소유자 확인 없이 삭제 */
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    public void deleteBookAsAdmin(Long bookId) {
        Book book = bookRepository.findById(bookId)
                .orElseThrow(() -> new BookNotFoundException(bookId));
        deleteWithRelations(book);
    }

    /** 탈퇴한 사람의 책 중 남겨 두는 책에 붙는 작가 이름 */
    public static final String WITHDRAWN_AUTHOR = "탈퇴한 사용자";

    /**
     * 회원 탈퇴 시 그 사람이 만든 책 정리 (만드는 중인 책도 포함).
     * 다른 사람이 다음 편을 쓴 공개 책은 시리즈가 끊기지 않게 남긴다 — 작가 이름을 "탈퇴한 사용자"로 바꾸고 계정과의 연결을 끊는다.
     * (내 책 A → 내 책 B → 남의 책 C 처럼 이어진 경우 A·B 를 모두 남긴다) 나머지 책은 삭제한다.
     */
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    public void deleteAllBooksOf(Long userId) {
        List<Book> books = bookRepository.findByPublishedBy(userId);
        if (books.isEmpty()) return;
        Set<Long> kept = booksToKeep(books, userId);
        for (Book book : books) {
            if (kept.contains(book.getId())) {
                book.orphan(WITHDRAWN_AUTHOR);
            } else {
                deleteWithRelations(book);
            }
        }
    }

    /** 남길 책: 공개·완성된 책 중, 다른 사람이 쓴 다음 편이 있거나 남기기로 한 내 책이 다음 편인 것 */
    private Set<Long> booksToKeep(List<Book> books, Long userId) {
        Map<Long, Book> mine = books.stream()
                .filter(b -> b.isPublic() && b.getStatus() == BookStatus.DONE)
                .collect(Collectors.toMap(Book::getId, b -> b));
        Set<Long> kept = new java.util.HashSet<>();
        if (mine.isEmpty()) return kept;
        List<Object[]> links = bookRepository.findSequelLinks(mine.keySet(), BookStatus.DONE);
        boolean changed = true;
        while (changed) {
            changed = false;
            for (Object[] link : links) {
                Long parentId = (Long) link[0];
                Long childId = (Long) link[1];
                Long childAuthor = (Long) link[2];
                boolean childStays = !userId.equals(childAuthor) || kept.contains(childId);
                if (childStays && kept.add(parentId)) changed = true;
            }
        }
        return kept;
    }

    /**
     * 표지가 없는 DONE 책 전체에 대해 백그라운드 표지 생성을 시작한다 (관리자).
     * @return 대상 책 수
     */
    @Transactional(readOnly = true)
    public int generateMissingCovers() {
        int queued = bookRepository.findByStatusAndNoCover(BookStatus.DONE).size();
        bookGenerationTask.generateMissingCoversAsync();
        return queued;
    }

    /**
     * 책 한 권의 표지를 백그라운드로 (다시) 생성한다 (관리자). 생성이 끝난(DONE) 책만 대상.
     */
    @Transactional(readOnly = true)
    public void generateCover(Long bookId) {
        Book book = bookRepository.findById(bookId)
                .orElseThrow(() -> new BookNotFoundException(bookId));
        if (book.getStatus() != BookStatus.DONE) {
            throw new IllegalStateException("생성이 완료된 책만 표지를 만들 수 있습니다. status=" + book.getStatus());
        }
        bookGenerationTask.generateCoverAsync(book.getId(), book.getTitle(), book.getGenre(), book.getContent());
    }

    /**
     * 책과 연관 데이터(리뷰·서재·알림)를 삭제하고, 커밋 후 Cloudinary 표지 삭제를 위해 이벤트를 발행한다.
     */
    private void deleteWithRelations(Book book) {
        Long bookId = book.getId();
        reviewRepository.deleteByBookId(bookId);
        userBookRepository.deleteByBookId(bookId);
        notificationRepository.deleteByBookId(bookId);
        bookLikeRepository.deleteByBookId(bookId);
        trendingService.forgetBook(bookId);
        bookRepository.detachSequels(bookId);
        bookRepository.delete(book);
        eventPublisher.publishEvent(new BookDeletedEvent(bookId, book.getCoverImageUrl()));
    }

    /**
     * 책 상세 조회. 같은 열람자가 일정 시간 안에 다시 연 경우가 아니면 조회수 +1 (ViewCountGuard).
     * 조회수순 캐시(books-views)는 조회마다 비우지 않고 TTL(5분)로 갱신한다.
     */
    public BookResponse getBookById(Long id, String viewerKey) {
        Book book = bookRepository.findById(id)
                .orElseThrow(() -> new BookNotFoundException(id));
        // 아직 완성되지 않았거나 비공개인 책은 만든 사람에게만 보인다 — 다른 사람에게는 없는 책처럼 응답한다
        boolean unfinished = book.isAiGenerated() && book.getStatus() != null && book.getStatus() != BookStatus.DONE;
        if ((unfinished || !book.isPublic()) && !isPublisher(book, viewerKey)) {
            throw new BookNotFoundException(id);
        }
        if (viewCountGuard.shouldCount(id, viewerKey)) {
            bookRepository.incrementViewCount(id);
            trendingService.recordView(id);
        }
        Double avgRating = reviewRepository.findAverageRatingByBookId(id);
        String authorAvatar = book.getPublishedBy() == null ? null
                : userRepository.findById(book.getPublishedBy())
                        .map(author -> Avatar.orDefault(author.getAvatar()))
                        .orElse(null);
        BookResponse response = buildResponse(book, avgRating, authorAvatar);
        attachParent(response, book, viewerKey);
        Long viewerId = viewerId(viewerKey);
        response.setLikedByMe(viewerId != null && bookLikeRepository.existsByBookIdAndUserId(id, viewerId));
        return response;
    }

    /** 앞 편 제목을 붙인다. 앞 편이 지워졌거나 비공개(열람자의 책이 아님)면 연결을 숨긴다 */
    private void attachParent(BookResponse response, Book book, String viewerKey) {
        if (book.getParentBookId() == null) return;
        Book parent = bookRepository.findById(book.getParentBookId()).orElse(null);
        if (parent == null || (!parent.isPublic() && !isPublisher(parent, viewerKey))) {
            response.setParentBookId(null);
            return;
        }
        response.setParentTitle(parent.getTitle());
    }

    /** 내 책 수정 — 완성된 내 책의 제목·본문·공개 여부 (보낸 값만) */
    @Transactional
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    public BookResponse updateMyBook(String email, Long bookId, UpdateBookRequest request) {
        User user = userRepository.getByEmail(email);
        Book book = bookRepository.findById(bookId)
                .orElseThrow(() -> new BookNotFoundException(bookId));
        if (!user.getId().equals(book.getPublishedBy())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "수정 권한이 없습니다.");
        }
        if (book.getStatus() != BookStatus.DONE) {
            throw new IllegalStateException("완성된 책만 수정할 수 있습니다.");
        }
        String title = request.title() == null ? null : request.title().strip();
        String content = request.content() == null ? null : request.content().strip();
        if ((title != null && title.isEmpty()) || (content != null && content.isEmpty())) {
            throw new IllegalArgumentException("제목과 본문은 비워 둘 수 없습니다.");
        }
        book.edit(title, content);
        if (request.isPublic() != null) {
            book.changeVisibility(request.isPublic());
        }
        bookRepository.save(book);
        BookResponse response = buildResponse(book, reviewRepository.findAverageRatingByBookId(bookId),
                Avatar.orDefault(user.getAvatar()));
        attachParent(response, book, VIEWER_USER_PREFIX + email);
        response.setLikedByMe(bookLikeRepository.existsByBookIdAndUserId(bookId, user.getId()));
        return response;
    }

    /** 시리즈 — 첫 편부터 이 책까지 이어진 순서 (공개·완성된 책만, 중간이 끊기면 거기부터) */
    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getSeries(Long id) {
        Book current = bookRepository.findById(id).filter(BookService::isListed)
                .orElseThrow(() -> new BookNotFoundException(id));
        java.util.LinkedList<Book> chain = new java.util.LinkedList<>();
        java.util.Set<Long> seen = new java.util.HashSet<>(List.of(id));
        chain.add(current);
        Long parentId = current.getParentBookId();
        while (parentId != null && chain.size() < MAX_SERIES_DEPTH && seen.add(parentId)) {
            Book parent = bookRepository.findById(parentId).filter(BookService::isListed).orElse(null);
            if (parent == null) break;
            chain.addFirst(parent);
            parentId = parent.getParentBookId();
        }
        return toSummaries(chain, true);
    }

    /** 다른 사람에게 보이는 책인지 (공개 + 완성) */
    private static boolean isListed(Book book) {
        return book.isPublic() && !book.isReportHidden()
                && (!book.isAiGenerated() || book.getStatus() == BookStatus.DONE);
    }

    /** 열람자 식별 값(로그인 사용자는 "u:이메일")이 이 책을 만든 사람인지 */
    private boolean isPublisher(Book book, String viewerKey) {
        if (book.getPublishedBy() == null) return false;
        return book.getPublishedBy().equals(viewerId(viewerKey));
    }

    /** 열람자 식별 값이 로그인 사용자의 것이면 그 사용자 id, 아니면 null */
    private Long viewerId(String viewerKey) {
        if (viewerKey == null || !viewerKey.startsWith(VIEWER_USER_PREFIX)) return null;
        return userRepository.findByEmail(viewerKey.substring(VIEWER_USER_PREFIX.length()))
                .map(User::getId)
                .orElse(null);
    }

    /** 이 책을 이어 쓴 다음 편 목록 (작가 닉네임 포함) */
    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getSequels(Long id, String viewerEmail) {
        return toSummaries(withoutBlocked(bookRepository.findSequels(id, BookStatus.DONE, SEQUEL_LIMIT), viewerEmail), true);
    }

    private static final int TRENDING_COUNT = 10;

    /** 이번 주 인기 책 (최대 10권) — 최근 7일의 조회수·좋아요·리뷰 점수 순. 숨긴 작가의 책은 뺀다 */
    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getTrendingBooks(String viewerEmail) {
        List<Long> ranked = trendingService.rankedBookIds();
        if (ranked.isEmpty()) return List.of();
        Map<Long, Book> visible = bookRepository.findVisibleByIds(ranked, BookStatus.DONE).stream()
                .collect(Collectors.toMap(Book::getId, b -> b));
        List<Book> ordered = ranked.stream().map(visible::get).filter(java.util.Objects::nonNull)
                .collect(Collectors.toList());
        return toSummaries(withoutBlocked(ordered, viewerEmail).stream().limit(TRENDING_COUNT).toList(), true);
    }

    private static final int RECOMMENDATION_COUNT = 3;
    private static final Limit RECOMMENDATION_POOL = Limit.of(30);

    /**
     * 이 책을 다 읽은 사람에게 권할 책 (최대 3권) — 같은 작가의 책 한 권을 먼저, 나머지는 같은 장르에서
     * 좋아요·조회수가 많은 순으로 고른다. 내가 만든 책, 이미 읽기 시작한 책, 숨긴 작가의 책,
     * 이 책의 다음 편(따로 보여 준다)은 뺀다.
     */
    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getRecommendations(Long id, String viewerEmail) {
        Book book = bookRepository.findById(id).orElseThrow(() -> new BookNotFoundException(id));
        Long viewerId = viewerEmail == null ? null
                : userRepository.findByEmail(viewerEmail).map(User::getId).orElse(null);
        if (!book.isReadableBy(viewerId)) throw new BookNotFoundException(id);

        Set<Long> alreadyRead = viewerId == null ? Set.of()
                : userBookRepository
                        .findByUserIdAndStatusIn(viewerId, Set.of(ReadingStatus.READING, ReadingStatus.DONE))
                        .stream().map(ub -> ub.getBook().getId()).collect(Collectors.toSet());

        List<Book> sameAuthor = book.getPublishedBy() == null ? List.of()
                : recommendable(bookRepository.findOtherBooksByAuthor(
                        book.getPublishedBy(), id, BookStatus.DONE, RECOMMENDATION_POOL), id, viewerId, viewerEmail, alreadyRead);
        List<Book> sameGenre = book.getGenre() == null ? List.of()
                : recommendable(bookRepository.findOtherBooksByGenre(
                        book.getGenre(), id, BookStatus.DONE, RECOMMENDATION_POOL), id, viewerId, viewerEmail, alreadyRead);

        Map<Long, Book> picked = new java.util.LinkedHashMap<>();
        if (!sameAuthor.isEmpty()) picked.put(sameAuthor.get(0).getId(), sameAuthor.get(0));
        for (List<Book> pool : List.of(sameGenre, sameAuthor)) {
            for (Book candidate : pool) {
                if (picked.size() >= RECOMMENDATION_COUNT) break;
                picked.putIfAbsent(candidate.getId(), candidate);
            }
        }
        return toSummaries(List.copyOf(picked.values()), true);
    }

    private List<Book> recommendable(List<Book> books, Long bookId, Long viewerId, String viewerEmail,
                                     Set<Long> alreadyRead) {
        return withoutBlocked(books, viewerEmail).stream()
                .filter(b -> !alreadyRead.contains(b.getId()))
                .filter(b -> viewerId == null || !viewerId.equals(b.getPublishedBy()))
                .filter(b -> !bookId.equals(b.getParentBookId()))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getAllBooks(String keyword, String viewerEmail) {
        return toSummaries(withoutBlocked(
                bookRepository.findVisibleBooks(normalizeKeyword(keyword), BookStatus.DONE, LIST_LIMIT), viewerEmail), false);
    }

    @Transactional(readOnly = true)
    public Page<BookSummaryResponse> getAllBooksPageable(String keyword, Pageable pageable) {
        Page<Book> page = bookRepository.findVisibleBooksPage(normalizeKeyword(keyword), BookStatus.DONE, pageable);
        return new PageImpl<>(toSummaries(page.getContent(), false), pageable, page.getTotalElements());
    }

    /**
     * latest: id 커서 기반 무한 스크롤 (cursor = 마지막 책 id).
     * rating / views / likes: 순위 기반 무한 스크롤 (cursor = 지금까지 받은 개수) — rating·views 는 쪽마다 5분 캐시.
     * 숨긴 작가의 책은 쪽을 읽은 뒤에 뺀다 — 커서는 빼기 전 목록 기준이라 쪽이 조금 덜 찰 수 있다.
     */
    @Transactional(readOnly = true)
    public BookCursorResponse getBooksCursor(String keyword, Long cursor, int size, String sort, String viewerEmail) {
        String kw = normalizeKeyword(keyword);
        boolean byRating = "rating".equals(sort);

        boolean byLikes = "likes".equals(sort);

        if (byRating || byLikes || "views".equals(sort)) {
            long offset = cursor == null ? 0 : Math.max(0, cursor);
            PageRequest page = PageRequest.of((int) (offset / size), size);
            List<Book> books = byRating
                    ? bookRepository.findBooksSortedByRating(kw, BookStatus.DONE, page)
                    : byLikes
                    ? bookRepository.findBooksSortedByLikes(kw, BookStatus.DONE, page)
                    : bookRepository.findBooksSortedByViews(kw, BookStatus.DONE, page);
            boolean hasMore = books.size() == size;
            Long nextCursor = hasMore ? (long) page.getPageNumber() * size + books.size() : null;
            return new BookCursorResponse(toSummaries(withoutBlocked(books, viewerEmail), false), nextCursor, hasMore);
        }

        List<Book> books = bookRepository.findBooksWithCursor(cursor, kw, BookStatus.DONE, PageRequest.of(0, size));
        Long nextCursor = books.isEmpty() ? null : books.get(books.size() - 1).getId();
        return new BookCursorResponse(toSummaries(withoutBlocked(books, viewerEmail), false), nextCursor, books.size() == size);
    }

    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getPublicBooks(String viewerEmail) {
        return toSummaries(withoutBlocked(bookRepository.findPublicBooks(LIST_LIMIT), viewerEmail), true);
    }

    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getFeedBooks(String email) {
        User user = userRepository.getByEmail(email);
        List<Long> followingIds = followRepository.findFollowingIds(user.getId());
        if (followingIds.isEmpty()) return List.of();
        return toSummaries(withoutBlocked(bookRepository.findFeedBooks(followingIds, LIST_LIMIT), email), true);
    }

    /** 내가 좋아요한 책 (최근에 누른 것부터) */
    @Transactional(readOnly = true)
    public List<BookSummaryResponse> getLikedBooks(String email) {
        User user = userRepository.getByEmail(email);
        return toSummaries(withoutBlocked(
                bookRepository.findLikedBooks(user.getId(), BookStatus.DONE, LIST_LIMIT), email), true);
    }

    /** 열람자가 숨긴 작가의 책을 뺀다 (로그인하지 않았거나 숨긴 작가가 없으면 그대로) */
    private List<Book> withoutBlocked(List<Book> books, String viewerEmail) {
        if (viewerEmail == null || books.isEmpty()) return books;
        Set<Long> blocked = userRepository.findByEmail(viewerEmail)
                .map(viewer -> Set.copyOf(userBlockRepository.findBlockedIds(viewer.getId())))
                .orElse(Set.of());
        if (blocked.isEmpty()) return books;
        return books.stream()
                .filter(b -> b.getPublishedBy() == null || !blocked.contains(b.getPublishedBy()))
                .collect(Collectors.toList());
    }

    private static String normalizeKeyword(String keyword) {
        return (keyword != null && !keyword.isBlank()) ? keyword : null;
    }

    /** 평점(배치 조회)과 필요 시 작가 닉네임을 붙여 목록용 응답으로 변환 */
    private List<BookSummaryResponse> toSummaries(List<Book> books, boolean withNickname) {
        return toSummaries(books, withNickname, null);
    }

    /** readers: 책 id → [읽기 시작한 사람, 다 읽은 사람] (내 책 목록에서만, 아니면 null) */
    private List<BookSummaryResponse> toSummaries(List<Book> books, boolean withNickname, Map<Long, long[]> readers) {
        Map<Long, Long> reviewCounts = new HashMap<>();
        Map<Long, Double> ratingCache = buildRatingCache(books, reviewCounts);
        Map<Long, User> authorCache = withNickname ? buildAuthorCache(books) : Map.of();
        Map<Long, String> parentTitles = buildParentTitles(books);
        return books.stream()
                // Map.of().get(null) 은 NPE — 작가 없는 책(관리자 직접 등록)이 하나라도 있으면 목록 전체가 500 이 됐다
                .map(b -> buildSummary(b,
                        b.getPublishedBy() == null ? null : authorCache.get(b.getPublishedBy()),
                        ratingCache.get(b.getId()),
                        b.getParentBookId() == null ? null : parentTitles.get(b.getParentBookId()),
                        reviewCounts.getOrDefault(b.getId(), 0L),
                        readers == null ? null : readers.getOrDefault(b.getId(), new long[2])))
                .collect(Collectors.toList());
    }

    /** 이어 쓴 책들의 앞 편 제목 (공개·완성된 앞 편만) — 목록에서 "○○ 다음 이야기" 로 보여 준다 */
    private Map<Long, String> buildParentTitles(List<Book> books) {
        List<Long> parentIds = books.stream()
                .map(Book::getParentBookId)
                .filter(id -> id != null)
                .distinct()
                .collect(Collectors.toList());
        Map<Long, String> map = new HashMap<>();
        if (parentIds.isEmpty()) return map;
        bookRepository.findListedTitles(parentIds, BookStatus.DONE)
                .forEach(row -> map.put((Long) row[0], (String) row[1]));
        return map;
    }

    private Map<Long, User> buildAuthorCache(List<Book> books) {
        List<Long> userIds = books.stream()
                .map(Book::getPublishedBy)
                .filter(id -> id != null)
                .distinct()
                .collect(Collectors.toList());
        return userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
    }

    /** @param reviewCounts 책별 리뷰 수를 함께 담아 준다 */
    private Map<Long, Double> buildRatingCache(List<Book> books, Map<Long, Long> reviewCounts) {
        List<Long> bookIds = books.stream().map(Book::getId).collect(Collectors.toList());
        Map<Long, Double> map = new HashMap<>();
        if (bookIds.isEmpty()) return map;
        reviewRepository.findAverageRatingsByBookIds(bookIds)
                .forEach(row -> {
                    map.put((Long) row[0], (Double) row[1]);
                    if (row.length > 2 && row[2] != null) reviewCounts.put((Long) row[0], ((Number) row[2]).longValue());
                });
        return map;
    }

    private String statusName(Book book) {
        return book.getStatus() != null ? book.getStatus().name() : BookStatus.DONE.name();
    }

    private BookSummaryResponse buildSummary(Book book, User author, Double avgRating, String parentTitle,
                                             Long reviewCount, long[] readers) {
        return BookSummaryResponse.builder()
                .reviewCount(reviewCount)
                .readerCount(readers == null ? null : readers[0])
                .finishedCount(readers == null ? null : readers[1])
                .id(book.getId())
                .title(book.getTitle())
                .author(book.getAuthor())
                .isbn(book.getIsbn())
                .coverImageUrl(book.getCoverImageUrl())
                .publishedDate(book.getPublishedDate() != null
                        ? book.getPublishedDate().toString() : null)
                .price(book.getPrice())
                .description(book.getDescription())
                .isAiGenerated(book.isAiGenerated())
                .genre(book.getGenre())
                .tone(book.getTone())
                .status(statusName(book))
                .isPublic(book.isPublic())
                .publishedBy(book.getPublishedBy())
                .authorNickname(author == null ? null : (author.getNickname() != null ? author.getNickname() : ""))
                .authorAvatar(author == null ? null : Avatar.orDefault(author.getAvatar()))
                .averageRating(avgRating)
                .viewCount(book.getViewCount())
                .likeCount(book.getLikeCount())
                .parentBookId(book.getParentBookId())
                .parentTitle(parentTitle)
                .build();
    }

    private BookResponse buildResponse(Book book, Double avgRating) {
        return buildResponse(book, avgRating, null);
    }

    private BookResponse buildResponse(Book book, Double avgRating, String authorAvatar) {
        return BookResponse.builder()
                .authorAvatar(authorAvatar)
                .parentBookId(book.getParentBookId())
                .id(book.getId())
                .title(book.getTitle())
                .author(book.getAuthor())
                .isbn(book.getIsbn())
                .coverImageUrl(book.getCoverImageUrl())
                .publishedDate(book.getPublishedDate() != null
                        ? book.getPublishedDate().toString() : null)
                .price(book.getPrice())
                .description(book.getDescription())
                .content(book.getContent())
                .isAiGenerated(book.isAiGenerated())
                .genre(book.getGenre())
                .tone(book.getTone())
                .status(statusName(book))
                .isPublic(book.isPublic())
                .publishedBy(book.getPublishedBy())
                .averageRating(avgRating)
                .viewCount(book.getViewCount())
                .likeCount(book.getLikeCount())
                .build();
    }
}
