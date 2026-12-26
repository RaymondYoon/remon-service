package com.remon.like;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BookNotFoundException;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class LikeService {

    private final BookLikeRepository likeRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;

    public LikeService(BookLikeRepository likeRepository, BookRepository bookRepository,
                       UserRepository userRepository) {
        this.likeRepository = likeRepository;
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
    }

    /** 좋아요 — 이미 눌렀으면 그대로 둔다 */
    public LikeResponse like(String email, Long bookId) {
        User user = userRepository.getByEmail(email);
        readableBook(bookId, user);
        if (!likeRepository.existsByBookIdAndUserId(bookId, user.getId())) {
            likeRepository.save(new BookLike(bookId, user.getId()));
            bookRepository.incrementLikeCount(bookId);
        }
        return new LikeResponse(true, currentCount(bookId));
    }

    /** 좋아요 취소 — 누른 적이 없으면 그대로 둔다 */
    public LikeResponse unlike(String email, Long bookId) {
        User user = userRepository.getByEmail(email);
        readableBook(bookId, user);
        if (likeRepository.deleteLike(bookId, user.getId()) > 0) {
            bookRepository.decrementLikeCount(bookId);
        }
        return new LikeResponse(false, currentCount(bookId));
    }

    private long currentCount(Long bookId) {
        return bookRepository.findLikeCount(bookId).orElse(0L);
    }

    /** 완성된 공개 책(또는 내 책)에만 좋아요를 누를 수 있다 — 아니면 없는 책처럼 응답 */
    private void readableBook(Long bookId, User user) {
        Book book = bookRepository.findById(bookId).orElseThrow(() -> new BookNotFoundException(bookId));
        boolean finished = !book.isAiGenerated() || book.getStatus() == BookStatus.DONE;
        boolean mine = user.getId().equals(book.getPublishedBy());
        if (!finished || (!book.isPublic() && !mine)) {
            throw new BookNotFoundException(bookId);
        }
    }
}
