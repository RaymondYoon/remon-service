package com.remon.block;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface UserBlockRepository extends JpaRepository<UserBlock, Long> {

    boolean existsByBlockerIdAndBlockedId(Long blockerId, Long blockedId);

    @Query("SELECT ub.blockedId FROM UserBlock ub WHERE ub.blockerId = :blockerId")
    List<Long> findBlockedIds(@Param("blockerId") Long blockerId);

    List<UserBlock> findByBlockerIdOrderByIdDesc(Long blockerId, Limit limit);

    @Modifying
    @Query("DELETE FROM UserBlock ub WHERE ub.blockerId = :blockerId AND ub.blockedId = :blockedId")
    void deleteBlock(@Param("blockerId") Long blockerId, @Param("blockedId") Long blockedId);

    /** 탈퇴한 사람이 숨겼거나, 그 사람을 숨긴 기록을 모두 지운다 */
    @Modifying
    @Query("DELETE FROM UserBlock ub WHERE ub.blockerId = :userId OR ub.blockedId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
