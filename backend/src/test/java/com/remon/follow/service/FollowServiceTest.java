package com.remon.follow.service;

import com.remon.follow.dto.FollowUserResponse;
import com.remon.follow.entity.Follow;
import com.remon.follow.repository.FollowRepository;
import com.remon.notification.entity.NotificationType;
import com.remon.notification.service.NotificationService;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FollowServiceTest {

    private static final String ME_EMAIL = "me@test.com";

    @Mock private FollowRepository followRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;

    @InjectMocks private FollowService followService;

    private User me;
    private User writer;

    @BeforeEach
    void setUp() {
        me = user(1L, ME_EMAIL, "나");
        writer = user(2L, "writer@test.com", "작가");
    }

    private static User user(Long id, String email, String nickname) {
        return User.builder().id(id).email(email).nickname(nickname).provider("local").role(Role.USER).build();
    }

    @Test
    @DisplayName("follow - 팔로우를 저장하고 대상에게 FOLLOW 알림을 보낸다")
    void follow_성공() {
        when(userRepository.getByEmail(ME_EMAIL)).thenReturn(me);
        when(userRepository.findById(2L)).thenReturn(Optional.of(writer));
        when(followRepository.existsByFollowerIdAndFollowingId(1L, 2L)).thenReturn(false);

        followService.follow(ME_EMAIL, 2L);

        verify(followRepository).save(any(Follow.class));
        verify(notificationService).createNotification(2L, 1L, NotificationType.FOLLOW, "나님이 팔로우했습니다.");
    }

    @Test
    @DisplayName("follow - 자기 자신은 팔로우할 수 없다")
    void follow_자기_자신() {
        when(userRepository.getByEmail(ME_EMAIL)).thenReturn(me);

        assertThatThrownBy(() -> followService.follow(ME_EMAIL, 1L))
                .isInstanceOf(IllegalArgumentException.class);
        verify(followRepository, never()).save(any());
    }

    @Test
    @DisplayName("follow - 없는 사용자는 NoSuchElementException(404)")
    void follow_대상_없음() {
        when(userRepository.getByEmail(ME_EMAIL)).thenReturn(me);
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> followService.follow(ME_EMAIL, 99L))
                .isInstanceOf(NoSuchElementException.class);
    }

    @Test
    @DisplayName("follow - 이미 팔로우 중이면 저장·알림 없이 예외")
    void follow_중복() {
        when(userRepository.getByEmail(ME_EMAIL)).thenReturn(me);
        when(userRepository.findById(2L)).thenReturn(Optional.of(writer));
        when(followRepository.existsByFollowerIdAndFollowingId(1L, 2L)).thenReturn(true);

        assertThatThrownBy(() -> followService.follow(ME_EMAIL, 2L))
                .isInstanceOf(IllegalStateException.class);
        verify(followRepository, never()).save(any());
        verify(notificationService, never()).createNotification(anyLong(), anyLong(), any(), any());
    }

    @Test
    @DisplayName("unfollow - 팔로우 중이 아니면 예외, 팔로우 중이면 삭제")
    void unfollow() {
        when(userRepository.getByEmail(ME_EMAIL)).thenReturn(me);
        when(followRepository.existsByFollowerIdAndFollowingId(1L, 2L)).thenReturn(false, true);

        assertThatThrownBy(() -> followService.unfollow(ME_EMAIL, 2L))
                .isInstanceOf(IllegalStateException.class);

        followService.unfollow(ME_EMAIL, 2L);
        verify(followRepository).deleteByFollowerIdAndFollowingId(1L, 2L);
    }

    @Test
    @DisplayName("getFollowers - 내 팔로잉 id 를 한 번만 조회해 각 팔로워의 팔로우 여부를 채운다")
    void getFollowers_팔로우_여부() {
        User other = user(3L, "other@test.com", "독자");
        when(followRepository.findByFollowingId(2L)).thenReturn(List.of(
                Follow.builder().follower(me).following(writer).build(),
                Follow.builder().follower(other).following(writer).build()));
        when(followRepository.findFollowingIds(1L)).thenReturn(List.of(2L, 3L));

        List<FollowUserResponse> result = followService.getFollowers(2L, 1L);

        assertThat(result).extracting(FollowUserResponse::getUserId).containsExactly(1L, 3L);
        assertThat(result).extracting(FollowUserResponse::isFollowing).containsExactly(false, true);
        verify(followRepository, never()).existsByFollowerIdAndFollowingId(anyLong(), anyLong());
    }

    @Test
    @DisplayName("getFollowing - 비로그인이면 팔로우 여부는 모두 false 이고 추가 조회를 하지 않는다")
    void getFollowing_비로그인() {
        when(followRepository.findByFollowerId(1L)).thenReturn(List.of(
                Follow.builder().follower(me).following(writer).build()));

        List<FollowUserResponse> result = followService.getFollowing(1L, null);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).isFollowing()).isFalse();
        verify(followRepository, never()).findFollowingIds(anyLong());
    }
}
