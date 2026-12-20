package com.remon.library.service;

import com.remon.book.entity.Book;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BookNotFoundException;
import com.remon.library.dto.LibraryRequest;
import com.remon.library.dto.LibraryResponse;
import com.remon.library.entity.ReadingStatus;
import com.remon.library.entity.UserBook;
import com.remon.library.repository.UserBookRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LibraryServiceTest {

    private static final String EMAIL = "reader@test.com";
    private static final Long USER_ID = 1L;
    private static final Long BOOK_ID = 10L;

    @Mock private UserBookRepository userBookRepository;
    @Mock private UserRepository userRepository;
    @Mock private BookRepository bookRepository;

    @InjectMocks private LibraryService libraryService;

    private User reader;
    private Book book;

    @BeforeEach
    void setUp() {
        reader = User.builder().id(USER_ID).email(EMAIL).nickname("독자").provider("local").role(Role.USER).build();
        book = Book.builder().id(BOOK_ID).title("우주 고양이").author("작가").genre("SF").build();
        when(userRepository.getByEmail(EMAIL)).thenReturn(reader);
    }

    private UserBook entry(ReadingStatus status) {
        return UserBook.builder().id(100L).user(reader).book(book).status(status).build();
    }

    private void givenEntry(UserBook userBook) {
        when(userBookRepository.findByUserIdAndBookId(USER_ID, BOOK_ID)).thenReturn(Optional.ofNullable(userBook));
    }

    @Test
    @DisplayName("addToLibrary - SAVED 상태로 담는다")
    void addToLibrary_성공() {
        LibraryRequest request = new LibraryRequest();
        ReflectionTestUtils.setField(request, "bookId", BOOK_ID);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(book));
        when(userBookRepository.existsByUserIdAndBookId(USER_ID, BOOK_ID)).thenReturn(false);
        when(userBookRepository.save(any(UserBook.class))).thenAnswer(inv -> inv.getArgument(0));

        LibraryResponse response = libraryService.addToLibrary(EMAIL, request);

        assertThat(response.getBookId()).isEqualTo(BOOK_ID);
        assertThat(response.getStatus()).isEqualTo(ReadingStatus.SAVED);
        assertThat(response.getLastReadPage()).isZero();
    }

    @Test
    @DisplayName("addToLibrary - 이미 담긴 책은 다시 담을 수 없다")
    void addToLibrary_중복() {
        LibraryRequest request = new LibraryRequest();
        ReflectionTestUtils.setField(request, "bookId", BOOK_ID);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(book));
        when(userBookRepository.existsByUserIdAndBookId(USER_ID, BOOK_ID)).thenReturn(true);

        assertThatThrownBy(() -> libraryService.addToLibrary(EMAIL, request))
                .isInstanceOf(IllegalStateException.class);
        verify(userBookRepository, never()).save(any());
    }

    @Test
    @DisplayName("startReading - 서재에 없으면 READING 으로 새로 담는다 (upsert)")
    void startReading_서재에_없음() {
        givenEntry(null);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(book));

        libraryService.startReading(EMAIL, BOOK_ID);

        ArgumentCaptor<UserBook> saved = ArgumentCaptor.forClass(UserBook.class);
        verify(userBookRepository).save(saved.capture());
        assertThat(saved.getValue().getStatus()).isEqualTo(ReadingStatus.READING);
    }

    @Test
    @DisplayName("startReading - 서재에도 없고 책도 없으면 BookNotFoundException")
    void startReading_책_없음() {
        givenEntry(null);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> libraryService.startReading(EMAIL, BOOK_ID))
                .isInstanceOf(BookNotFoundException.class);
    }

    @Test
    @DisplayName("startReading - SAVED 는 READING 으로 바뀌고, 완독(DONE)한 책은 되돌리지 않는다")
    void startReading_상태_전이() {
        UserBook saved = entry(ReadingStatus.SAVED);
        givenEntry(saved);
        libraryService.startReading(EMAIL, BOOK_ID);
        assertThat(saved.getStatus()).isEqualTo(ReadingStatus.READING);

        UserBook done = entry(ReadingStatus.DONE);
        givenEntry(done);
        libraryService.startReading(EMAIL, BOOK_ID);
        assertThat(done.getStatus()).isEqualTo(ReadingStatus.DONE);

        verify(userBookRepository, never()).save(any());
    }

    @Test
    @DisplayName("savePage / markAsDone - 서재에 있는 책의 페이지·상태를 갱신한다")
    void savePage_markAsDone() {
        UserBook reading = entry(ReadingStatus.READING);
        givenEntry(reading);

        libraryService.savePage(EMAIL, BOOK_ID, 7);
        assertThat(reading.getLastReadPage()).isEqualTo(7);

        libraryService.markAsDone(EMAIL, BOOK_ID);
        assertThat(reading.getStatus()).isEqualTo(ReadingStatus.DONE);
    }

    @Test
    @DisplayName("savePage / markAsDone - 서재에 없는 책이면 조용히 무시한다")
    void savePage_서재에_없음() {
        givenEntry(null);

        libraryService.savePage(EMAIL, BOOK_ID, 3);
        libraryService.markAsDone(EMAIL, BOOK_ID);

        verify(userBookRepository, never()).save(any());
    }

    @Test
    @DisplayName("deleteFromLibrary - 서재에 없는 책은 NoSuchElementException(404), 있으면 삭제")
    void deleteFromLibrary() {
        givenEntry(null);
        assertThatThrownBy(() -> libraryService.deleteFromLibrary(EMAIL, BOOK_ID))
                .isInstanceOf(NoSuchElementException.class);

        UserBook saved = entry(ReadingStatus.SAVED);
        givenEntry(saved);
        libraryService.deleteFromLibrary(EMAIL, BOOK_ID);
        verify(userBookRepository).delete(saved);
    }
}
