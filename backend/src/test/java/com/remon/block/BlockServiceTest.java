package com.remon.block;

import com.remon.exception.UserNotFoundException;
import com.remon.follow.repository.FollowRepository;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BlockServiceTest {

    @Mock private UserBlockRepository userBlockRepository;
    @Mock private UserRepository userRepository;
    @Mock private FollowRepository followRepository;

    @InjectMocks private BlockService blockService;

    @BeforeEach
    void setUp() {
        when(userRepository.getByEmail("me@test.com"))
                .thenReturn(User.builder().id(1L).email("me@test.com").build());
    }

    @Test
    @DisplayName("숨기기 - 기록을 남기고, 팔로우하고 있었다면 함께 끊는다")
    void block_저장하고_팔로우해제() {
        when(userRepository.existsById(2L)).thenReturn(true);
        when(followRepository.existsByFollowerIdAndFollowingId(1L, 2L)).thenReturn(true);

        blockService.block("me@test.com", 2L);

        verify(userBlockRepository).save(any(UserBlock.class));
        verify(followRepository).deleteByFollowerIdAndFollowingId(1L, 2L);
    }

    @Test
    @DisplayName("숨기기 - 이미 숨긴 작가면 다시 저장하지 않는다")
    void block_이미숨김() {
        when(userRepository.existsById(2L)).thenReturn(true);
        when(userBlockRepository.existsByBlockerIdAndBlockedId(1L, 2L)).thenReturn(true);

        blockService.block("me@test.com", 2L);

        verify(userBlockRepository, never()).save(any());
    }

    @Test
    @DisplayName("숨기기 - 나 자신은 숨길 수 없다")
    void block_자기자신() {
        assertThatThrownBy(() -> blockService.block("me@test.com", 1L))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("숨기기 - 없는 사용자면 404")
    void block_없는사용자() {
        when(userRepository.existsById(99L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.block("me@test.com", 99L))
                .isInstanceOf(UserNotFoundException.class);
    }

    @Test
    @DisplayName("숨김 해제 - 기록을 지운다")
    void unblock() {
        blockService.unblock("me@test.com", 2L);

        verify(userBlockRepository).deleteBlock(1L, 2L);
    }
}
