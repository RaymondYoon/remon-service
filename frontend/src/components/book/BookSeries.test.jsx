import React from "react";
import { render, screen } from "@testing-library/react";
import BookSeries from "./BookSeries";

// CRA 의 Jest 는 react-router v7 패키지를 찾지 못한다 — 링크만 흉내 낸다
jest.mock("react-router-dom", () => ({
  Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a>,
}), { virtual: true });

const series = [
  { id: 1, title: "첫 번째 이야기", authorNickname: "레몬" },
  { id: 2, title: "두 번째 이야기", authorNickname: "라임" },
  { id: 3, title: "세 번째 이야기", author: "자몽" },
];

const renderSeries = (props) => render(<BookSeries {...props} />);

describe("BookSeries", () => {
  test("한 편뿐이면 아무것도 그리지 않는다", () => {
    const { container } = renderSeries({ series: [series[0]], currentId: "1" });
    expect(container).toBeEmptyDOMElement();
  });

  test("순서대로 보여 주고, 지금 책은 링크가 아닌 현재 위치로 표시한다", () => {
    renderSeries({ series, currentId: "2" });

    expect(screen.getByText("시리즈 · 3편째 이야기")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "1편첫 번째 이야기레몬",
      "2편두 번째 이야기라임",
      "3편세 번째 이야기자몽",
    ]);
    expect(screen.getByRole("link", { name: /첫 번째 이야기/ })).toHaveAttribute("href", "/book/1");
    expect(screen.queryByRole("link", { name: /두 번째 이야기/ })).toBeNull();
    expect(screen.getByText("두 번째 이야기").closest("[aria-current]")).toHaveAttribute("aria-current", "page");
  });
});
