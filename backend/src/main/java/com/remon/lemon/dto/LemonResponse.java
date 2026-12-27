package com.remon.lemon.dto;

public class LemonResponse {

    private final int lemonCount;
    private final int maxDaily;
    private final int usedToday;
    /** 레몬 제한이 없는 계정(관리자)인지 — true 면 lemonCount 는 항상 maxDaily 로 내려간다 */
    private final boolean unlimited;
    /** 오늘 리뷰 보너스 레몬(+1)을 아직 받을 수 있는지 */
    private final boolean bonusAvailable;

    public LemonResponse(int lemonCount, int maxDaily, int usedToday) {
        this(lemonCount, maxDaily, usedToday, false);
    }

    public LemonResponse(int lemonCount, int maxDaily, int usedToday, boolean unlimited) {
        this(lemonCount, maxDaily, usedToday, unlimited, false);
    }

    public LemonResponse(int lemonCount, int maxDaily, int usedToday, boolean unlimited, boolean bonusAvailable) {
        this.lemonCount = lemonCount;
        this.maxDaily = maxDaily;
        this.usedToday = usedToday;
        this.unlimited = unlimited;
        this.bonusAvailable = bonusAvailable;
    }

    public int getLemonCount() { return lemonCount; }
    public int getMaxDaily() { return maxDaily; }
    public int getUsedToday() { return usedToday; }
    public boolean isUnlimited() { return unlimited; }
    public boolean isBonusAvailable() { return bonusAvailable; }
}
