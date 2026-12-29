package com.remon.aiusage;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface AiUsageDailyRepository extends JpaRepository<AiUsageDaily, Long> {

    @Modifying
    @Query("""
            UPDATE AiUsageDaily u SET u.calls = u.calls + 1,
                   u.inputTokens = u.inputTokens + :input, u.outputTokens = u.outputTokens + :output
            WHERE u.usageDate = :day AND u.provider = :provider""")
    int addSuccess(@Param("day") LocalDate day, @Param("provider") String provider,
                   @Param("input") long input, @Param("output") long output);

    @Modifying
    @Query("""
            UPDATE AiUsageDaily u SET u.calls = u.calls + 1, u.failures = u.failures + 1,
                   u.lastError = :error, u.lastErrorAt = :at
            WHERE u.usageDate = :day AND u.provider = :provider""")
    int addFailure(@Param("day") LocalDate day, @Param("provider") String provider,
                   @Param("error") String error, @Param("at") LocalDateTime at);

    List<AiUsageDaily> findByUsageDateGreaterThanEqual(LocalDate since);

    Optional<AiUsageDaily> findByUsageDateAndProvider(LocalDate usageDate, String provider);

    /** since 부터 성공한 호출 수 */
    @Query("""
            SELECT COALESCE(SUM(u.calls - u.failures), 0) FROM AiUsageDaily u
            WHERE u.provider = :provider AND u.usageDate >= :since""")
    long countSucceededSince(@Param("provider") String provider, @Param("since") LocalDate since);

    /** 가장 최근에 오류가 난 날 */
    Optional<AiUsageDaily> findFirstByProviderAndLastErrorAtIsNotNullOrderByLastErrorAtDesc(String provider);
}
