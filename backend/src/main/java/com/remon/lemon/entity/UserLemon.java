package com.remon.lemon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;

@Entity
@Table(name = "user_lemon")
public class UserLemon {

    @Id
    private Long userId;

    @Column(nullable = false)
    private int lemonCount;

    private LocalDate lastChargeDate;

    /** 리뷰 보너스 레몬을 마지막으로 받은 날 (하루 한 번) */
    private LocalDate lastBonusDate;

    protected UserLemon() {}

    public UserLemon(Long userId, int lemonCount, LocalDate lastChargeDate) {
        this.userId = userId;
        this.lemonCount = lemonCount;
        this.lastChargeDate = lastChargeDate;
    }

    public Long getUserId() { return userId; }
    public int getLemonCount() { return lemonCount; }
    public LocalDate getLastChargeDate() { return lastChargeDate; }

    public void setLemonCount(int lemonCount) { this.lemonCount = lemonCount; }
    public void setLastChargeDate(LocalDate lastChargeDate) { this.lastChargeDate = lastChargeDate; }

    public LocalDate getLastBonusDate() { return lastBonusDate; }
    public void setLastBonusDate(LocalDate lastBonusDate) { this.lastBonusDate = lastBonusDate; }
}
