import { createSseParser } from "./sseParser";

const collect = () => {
  const events = [];
  const feed = createSseParser((e) => events.push(e));
  return { events, feed };
};

describe("createSseParser", () => {
  test("이벤트 이름과 데이터를 해석한다", () => {
    const { events, feed } = collect();

    feed('event:delta\ndata:{"text":"안녕"}\n\n');

    expect(events).toEqual([{ event: "delta", data: '{"text":"안녕"}' }]);
  });

  test("이벤트가 조각 경계에서 잘려도 완성된 뒤에 한 번만 전달한다", () => {
    const { events, feed } = collect();

    feed("event:del");
    feed('ta\ndata:{"te');
    expect(events).toHaveLength(0);
    feed('xt":"a"}\n');
    expect(events).toHaveLength(0);
    feed("\n");

    expect(events).toEqual([{ event: "delta", data: '{"text":"a"}' }]);
  });

  test("한 조각에 여러 이벤트가 들어 있으면 순서대로 전달한다", () => {
    const { events, feed } = collect();

    feed("event:title\ndata:1\n\nevent:delta\ndata:2\n\nevent:done\ndata:{}\n\n");

    expect(events.map((e) => e.event)).toEqual(["title", "delta", "done"]);
  });

  test("주석(keep-alive)은 무시하고, CRLF 줄바꿈과 'data: ' 뒤 공백을 처리한다", () => {
    const { events, feed } = collect();

    feed(":keep-alive\n\n");
    feed("event: step\r\ndata: {}\r\n\r\n");

    expect(events).toEqual([{ event: "step", data: "{}" }]);
  });

  test("event 줄이 없으면 message 이벤트", () => {
    const { events, feed } = collect();

    feed("data:hello\n\n");

    expect(events).toEqual([{ event: "message", data: "hello" }]);
  });
});
