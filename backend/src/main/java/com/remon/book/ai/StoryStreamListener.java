package com.remon.book.ai;

/**
 * 소설이 생성되는 동안의 중간 결과를 받는 리스너 (실시간 스트리밍용).
 * 최종 결과는 생성기의 반환값(GeneratedStory)이 기준이고, 여기로 오는 값은 화면 표시용 미리보기다.
 */
public interface StoryStreamListener {

    StoryStreamListener NONE = new StoryStreamListener() { };

    /** 제목이 확정됐을 때 한 번 */
    default void onTitle(String title) { }

    /** 본문이 이어서 생성될 때마다 (새로 생성된 조각만) */
    default void onContentDelta(String delta) { }

    /** 재시도 등으로 처음부터 다시 생성할 때 — 지금까지 받은 제목·본문을 버려야 한다 */
    default void onReset() { }

    /**
     * 본문이 목표 분량보다 짧아 같은 이야기를 보강해서 다시 쓰기 시작할 때.
     * onReset 처럼 지금까지 받은 제목·본문을 버려야 하고, 화면에는 "다듬는 중" 임을 표시한다.
     * 보강에 실패하면 onReset 후 원래 제목·본문이 다시 전달된다.
     */
    default void onRevise() { }
}
