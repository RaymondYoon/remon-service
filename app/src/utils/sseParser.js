/**
 * text/event-stream 본문을 조각 단위로 받아 이벤트로 해석한다.
 * 조각 경계는 임의의 위치에 올 수 있으므로, 빈 줄로 끝나지 않은 마지막 블록은 다음 조각까지 보관한다.
 *
 * @param {(event: {event: string, data: string}) => void} onEvent
 * @returns {(chunk: string) => void} 조각을 넣는 함수
 */
export function createSseParser(onEvent) {
  let buffer = "";

  return function feed(chunk) {
    buffer += chunk.replace(/\r\n/g, "\n");

    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);

      let event = "message";
      const data = [];
      block.split("\n").forEach((line) => {
        if (line.startsWith(":")) return; // 주석 (keep-alive)
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "event") event = value;
        else if (field === "data") data.push(value);
      });
      if (data.length > 0) onEvent({ event, data: data.join("\n") });
    }
  };
}
