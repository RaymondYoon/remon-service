package com.remon.book.service;

import com.remon.book.dto.BookSummaryResponse;
import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * 책 목록 응답 만들기 — 평점·리뷰 수, 작가 닉네임, 앞 편 제목을 책 수와 상관없이 각각 한 번의 조회로 붙인다.
 * (BookService 에서 분리 — 어떤 책을 보여 줄지는 BookService, 어떻게 보여 줄지는 여기)
 */
@Component
public class BookSummaryAssembler {

    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final ReviewRepository reviewRepository;

    public BookSummaryAssembler(BookRepository bookRepository, UserRepository userRepository,
                                ReviewRepository reviewRepository) {
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
        this.reviewRepository = reviewRepository;
    }

    public List<BookSummaryResponse> toSummaries(List<Book> books, boolean withNickname) {
        return toSummaries(books, withNickname, null);
    }

    /** readers: 책 id → [읽기 시작한 사람, 다 읽은 사람] (내 책 목록에서만, 아니면 null) */
    public List<BookSummaryResponse> toSummaries(List<Book> books, boolean withNickname, Map<Long, long[]> readers) {
        if (books.isEmpty()) return List.of();
        Map<Long, Long> reviewCounts = new HashMap<>();
        Map<Long, Double> ratings = loadRatings(books, reviewCounts);
        // 작가 이름은 책에 적어 둔 값(book.author)이 닉네임 변경을 놓쳤어도 지금 닉네임이 보이게 항상 붙인다
        Map<Long, User> authors = loadAuthors(books);
        Map<Long, String> parentTitles = loadParentTitles(books);
        return books.stream()
                // Map.of().get(null) 은 NPE — 작가 없는 책(관리자 직접 등록)이 하나라도 있으면 목록 전체가 500 이 됐다
                .map(b -> toSummary(b,
                        b.getPublishedBy() == null ? null : authors.get(b.getPublishedBy()),
                        ratings.get(b.getId()),
                        b.getParentBookId() == null ? null : parentTitles.get(b.getParentBookId()),
                        reviewCounts.getOrDefault(b.getId(), 0L),
                        readers == null ? null : readers.getOrDefault(b.getId(), new long[2])))
                .toList();
    }

    /** 이어 쓴 책들의 앞 편 제목 (공개·완성된 앞 편만) — 목록에서 "○○ 다음 이야기" 로 보여 준다 */
    private Map<Long, String> loadParentTitles(List<Book> books) {
        List<Long> parentIds = books.stream().map(Book::getParentBookId).filter(Objects::nonNull).distinct().toList();
        Map<Long, String> titles = new HashMap<>();
        if (parentIds.isEmpty()) return titles;
        bookRepository.findListedTitles(parentIds, BookStatus.DONE)
                .forEach(row -> titles.put((Long) row[0], (String) row[1]));
        return titles;
    }

    private Map<Long, User> loadAuthors(List<Book> books) {
        List<Long> userIds = books.stream().map(Book::getPublishedBy).filter(Objects::nonNull).distinct().toList();
        Map<Long, User> authors = new HashMap<>();
        if (userIds.isEmpty()) return authors;
        userRepository.findAllById(userIds).forEach(u -> authors.put(u.getId(), u));
        return authors;
    }

    /** @param reviewCounts 책별 리뷰 수를 함께 담아 준다 (평균 별점과 같은 쿼리) */
    private Map<Long, Double> loadRatings(List<Book> books, Map<Long, Long> reviewCounts) {
        Map<Long, Double> ratings = new HashMap<>();
        reviewRepository.findAverageRatingsByBookIds(books.stream().map(Book::getId).toList())
                .forEach(row -> {
                    ratings.put((Long) row[0], (Double) row[1]);
                    if (row.length > 2 && row[2] != null) reviewCounts.put((Long) row[0], ((Number) row[2]).longValue());
                });
        return ratings;
    }

    static String statusName(Book book) {
        return book.getStatus() != null ? book.getStatus().name() : BookStatus.DONE.name();
    }

    private BookSummaryResponse toSummary(Book book, User author, Double avgRating, String parentTitle,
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
                .adminHidden(book.isAdminHidden())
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
}
