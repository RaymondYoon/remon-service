package com.remon.follow.repository;

import com.remon.follow.entity.Follow;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FollowRepository extends JpaRepository<Follow, Long> {

    boolean existsByFollowerIdAndFollowingId(Long followerId, Long followingId);

    void deleteByFollowerIdAndFollowingId(Long followerId, Long followingId);

    /** 팔로워 목록 — 사람 정보를 같은 쿼리로 읽는다 (줄마다 따로 읽지 않게) */
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "follower")
    List<Follow> findByFollowingId(Long followingId);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "following")
    List<Follow> findByFollowerId(Long followerId);

    long countByFollowingId(Long userId);

    long countByFollowerId(Long userId);

    @Query("SELECT f.follower.id FROM Follow f WHERE f.following.id = :followingId ORDER BY f.id DESC")
    List<Long> findFollowerIds(@Param("followingId") Long followingId, org.springframework.data.domain.Limit limit);

    @Query("SELECT f.following.id FROM Follow f WHERE f.follower.id = :followerId")
    List<Long> findFollowingIds(@Param("followerId") Long followerId);

    /** 탈퇴한 사람이 한 팔로우와 그 사람을 향한 팔로우를 모두 지운다 */
    @org.springframework.data.jpa.repository.Modifying
    @Query("DELETE FROM Follow f WHERE f.follower.id = :userId OR f.following.id = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
