package com.remon.book.ai;

/**
 * 소설 텍스트 생성기. 구현체를 바꾸면 다른 LLM 으로 교체할 수 있다.
 */
public interface StoryTextGenerator {

    /**
     * @throws RuntimeException 생성·파싱 실패 시 (호출부가 FAILED + 레몬 환불 처리)
     */
    GeneratedStory generate(StoryPrompt prompt);

    /**
     * 생성 중간 결과를 listener 로 흘려보내며 생성한다 (실시간 스트리밍).
     * 스트리밍을 지원하지 않는 구현은 생성이 끝난 뒤 전체를 한 번에 전달한다.
     */
    default GeneratedStory generate(StoryPrompt prompt, StoryStreamListener listener) {
        GeneratedStory story = generate(prompt);
        listener.onTitle(story.title());
        listener.onContentDelta(story.content());
        return story;
    }

    /**
     * 표지 그림에 쓸 짧은 장면 설명(영어) — 주인공의 성별·나이대·겉모습과 배경을 본문에서 뽑는다.
     * 본문 앞부분만 보고 그리면 주인공 성별이 바뀌는 일이 있어 둔 단계.
     * @return 설명, 만들지 못했으면 null (표지는 본문 앞부분으로 그린다)
     */
    default String describeCover(String title, String content) {
        return null;
    }
}
