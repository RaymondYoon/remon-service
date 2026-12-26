package com.remon.library.service;

import com.remon.exception.BookNotFoundException;
import com.remon.book.entity.Book;
import com.remon.book.repository.BookRepository;
import com.remon.library.dto.LibraryRequest;
import com.remon.library.dto.LibraryResponse;
import com.remon.library.dto.SavePageRequest;
import com.remon.library.dto.UpdateStatusRequest;
import com.remon.library.entity.ReadingStatus;
import com.remon.library.entity.UserBook;
import com.remon.library.repository.UserBookRepository;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Set;

@Service
@Transactional
@RequiredArgsConstructor
public class LibraryService {

    private final UserBookRepository userBookRepository;
    private final UserRepository userRepository;
    private final BookRepository bookRepository;

    public LibraryResponse addToLibrary(String email, LibraryRequest request) {
        User user = userRepository.getByEmail(email);

        Book book = bookRepository.findById(request.getBookId())
                .orElseThrow(() -> new BookNotFoundException(request.getBookId()));
        // 남의 비공개·미완성 책은 없는 책처럼 응답한다
        if (!book.isReadableBy(user.getId())) {
            throw new BookNotFoundException(request.getBookId());
        }

        if (userBookRepository.existsByUserIdAndBookId(user.getId(), book.getId())) {
            throw new IllegalStateException("이미 서재에 담긴 책입니다.");
        }

        UserBook userBook = UserBook.builder()
                .user(user)
                .book(book)
                .build();

        return LibraryResponse.from(userBookRepository.save(userBook));
    }

    @Transactional(readOnly = true)
    public List<LibraryResponse> getMyLibrary(String email) {
        User user = userRepository.getByEmail(email);

        return userBookRepository.findByUserId(user.getId()).stream()
                // 담아 둔 뒤 작가가 비공개로 돌린 책은 목록에서 뺀다 (내 책은 그대로)
                .filter(ub -> ub.getBook().isPublic() || user.getId().equals(ub.getBook().getPublishedBy()))
                .map(LibraryResponse::from)
                .toList();
    }

    public LibraryResponse updateStatus(String email, Long bookId, UpdateStatusRequest request) {
        User user = userRepository.getByEmail(email);

        UserBook userBook = userBookRepository.findByUserIdAndBookId(user.getId(), bookId)
                .orElseThrow(() -> new NoSuchElementException("서재에 없는 책입니다. bookId=" + bookId));

        userBook.updateStatus(request.getStatus());
        return LibraryResponse.from(userBook);
    }

    /**
     * 읽기 시작 — 서재에 없으면 READING 상태로 자동 추가(upsert).
     * SAVED 상태면 READING으로 변경, 이미 READING/DONE이면 그대로 유지.
     */
    public void startReading(String email, Long bookId) {
        User user = userRepository.getByEmail(email);

        userBookRepository.findByUserIdAndBookId(user.getId(), bookId)
                .ifPresentOrElse(
                        ub -> {
                            if (ub.getStatus() == ReadingStatus.SAVED) {
                                ub.updateStatus(ReadingStatus.READING);
                            }
                            ub.touchRead();
                        },
                        () -> {
                            Book book = bookRepository.findById(bookId)
                                    .orElseThrow(() -> new BookNotFoundException(bookId));
                            if (!book.isReadableBy(user.getId())) {
                                throw new BookNotFoundException(bookId);
                            }
                            UserBook newEntry = UserBook.builder()
                                    .user(user)
                                    .book(book)
                                    .status(ReadingStatus.READING)
                                    .lastReadAt(java.time.LocalDateTime.now())
                                    .build();
                            userBookRepository.save(newEntry);
                        }
                );
    }

    /**
     * 현재 읽은 페이지 저장. 서재에 없으면 무시.
     */
    public void savePage(String email, Long bookId, int page) {
        User user = userRepository.getByEmail(email);

        userBookRepository.findByUserIdAndBookId(user.getId(), bookId)
                .ifPresent(ub -> ub.updateLastReadPage(page));
    }

    /**
     * 마지막 페이지 도달 시 DONE 처리. 서재에 없으면 무시.
     */
    public void markAsDone(String email, Long bookId) {
        User user = userRepository.getByEmail(email);

        userBookRepository.findByUserIdAndBookId(user.getId(), bookId)
                .ifPresent(ub -> ub.updateStatus(ReadingStatus.DONE));
    }

    @Transactional(readOnly = true)
    public List<Long> getMyBookIds(String email) {
        User user = userRepository.getByEmail(email);
        return userBookRepository.findByUserId(user.getId()).stream()
                .map(ub -> ub.getBook().getId())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Long> getMyReadingBookIds(String email) {
        User user = userRepository.getByEmail(email);
        return userBookRepository
                .findByUserIdAndStatusIn(user.getId(), Set.of(ReadingStatus.READING, ReadingStatus.DONE))
                .stream()
                .map(ub -> ub.getBook().getId())
                .toList();
    }

    public void deleteFromLibrary(String email, Long bookId) {
        User user = userRepository.getByEmail(email);

        UserBook userBook = userBookRepository.findByUserIdAndBookId(user.getId(), bookId)
                .orElseThrow(() -> new NoSuchElementException("서재에 없는 책입니다. bookId=" + bookId));

        userBookRepository.delete(userBook);
    }
}
