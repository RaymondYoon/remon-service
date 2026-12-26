package com.remon.block;

import com.remon.exception.UserNotFoundException;
import com.remon.follow.repository.FollowRepository;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/** 작가 숨기기 — 숨긴 작가의 책·리뷰는 목록에서 빠진다 (BookService, ReviewService 가 UserBlockRepository 로 거른다) */
@Service
@Transactional
public class BlockService {

    private static final Limit LIST_LIMIT = Limit.of(200);

    private final UserBlockRepository userBlockRepository;
    private final UserRepository userRepository;
    private final FollowRepository followRepository;

    public BlockService(UserBlockRepository userBlockRepository, UserRepository userRepository,
                        FollowRepository followRepository) {
        this.userBlockRepository = userBlockRepository;
        this.userRepository = userRepository;
        this.followRepository = followRepository;
    }

    /** 숨기기 — 여러 번 눌러도 한 번만 반영. 팔로우하고 있었다면 함께 끊는다 */
    public void block(String email, Long targetUserId) {
        User me = userRepository.getByEmail(email);
        if (me.getId().equals(targetUserId)) {
            throw new IllegalArgumentException("나 자신은 숨길 수 없어요.");
        }
        if (!userRepository.existsById(targetUserId)) {
            throw new UserNotFoundException();
        }
        if (userBlockRepository.existsByBlockerIdAndBlockedId(me.getId(), targetUserId)) return;
        userBlockRepository.save(new UserBlock(me.getId(), targetUserId));
        if (followRepository.existsByFollowerIdAndFollowingId(me.getId(), targetUserId)) {
            followRepository.deleteByFollowerIdAndFollowingId(me.getId(), targetUserId);
        }
    }

    public void unblock(String email, Long targetUserId) {
        User me = userRepository.getByEmail(email);
        userBlockRepository.deleteBlock(me.getId(), targetUserId);
    }

    @Transactional(readOnly = true)
    public List<BlockedUserResponse> getBlockedUsers(String email) {
        User me = userRepository.getByEmail(email);
        List<UserBlock> blocks = userBlockRepository.findByBlockerIdOrderByIdDesc(me.getId(), LIST_LIMIT);
        Map<Long, User> users = userRepository.findAllById(
                        blocks.stream().map(UserBlock::getBlockedId).collect(Collectors.toList())).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        return blocks.stream()
                .map(block -> {
                    User user = users.get(block.getBlockedId());
                    if (user == null) return null;
                    return new BlockedUserResponse(user.getId(), user.getNickname(),
                            Avatar.orDefault(user.getAvatar()), block.getCreatedAt().toLocalDate().toString());
                })
                .filter(Objects::nonNull)
                .collect(Collectors.toList());
    }
}
