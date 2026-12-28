import React, { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookReviews from "./BookReviews";
import { createReview, replyToReview } from "../../api/reviewApi";

jest.mock("../../api/reviewApi", () => ({
  createReview: jest.fn(), deleteReview: jest.fn(), replyToReview: jest.fn(), deleteReviewReply: jest.fn(),
}));
jest.mock("../../api/bookApi", () => ({ adminDeleteReview: jest.fn() }));
jest.mock("../../hooks/useToast", () => ({ useToast: () => jest.fn() }));

const Harness = ({ initial = [], ...props }) => {
  const [reviews, setReviews] = useState(initial);
  return <BookReviews bookId="7" reviews={reviews} onChange={setReviews} averageRating={null} {...props} />;
};

describe("BookReviews", () => {
  beforeEach(() => jest.clearAllMocks());

  test("내 책이면 작성 폼 대신 안내를 보여 준다", () => {
    render(<Harness loggedIn me={{ id: 1 }} isMine />);
    expect(screen.getByText(/내가 만든 책에는 리뷰를 남길 수 없어요/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "리뷰 남기기" })).toBeNull();
  });

  test("작가는 독자의 리뷰에 답글을 달 수 있고, 독자에게는 답글 버튼이 보이지 않는다", async () => {
    const review = { id: 3, userId: 2, nickname: "독자", rating: 5, content: "재밌어요", createdAt: "2026-12-28" };
    replyToReview.mockResolvedValue({ data: { ...review, reply: "고마워요", repliedAt: "2026-12-28" } });
    const { unmount } = render(<Harness initial={[review]} loggedIn me={{ id: 1 }} isMine />);

    userEvent.click(screen.getByRole("button", { name: "답글 달기" }));
    userEvent.type(screen.getByLabelText("작가의 답글"), "고마워요");
    userEvent.click(screen.getByRole("button", { name: "답글 남기기" }));

    expect(await screen.findByText("작가의 답글")).toBeInTheDocument();
    expect(screen.getByText("고마워요")).toBeInTheDocument();
    expect(replyToReview).toHaveBeenCalledWith("7", 3, "고마워요");
    expect(screen.getByRole("button", { name: "답글 고치기" })).toBeInTheDocument();
    unmount();

    render(<Harness initial={[{ ...review, reply: "고마워요" }]} loggedIn me={{ id: 2 }} />);
    expect(screen.getByText("작가의 답글")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /답글 (달기|고치기)/ })).toBeNull();
  });

  test("별점 없이 남기려 하면 서버에 보내지 않고 안내한다", () => {
    render(<Harness loggedIn me={{ id: 1 }} />);
    userEvent.click(screen.getByRole("button", { name: "리뷰 남기기" }));
    expect(screen.getByText("별점을 선택해주세요.")).toBeInTheDocument();
    expect(createReview).not.toHaveBeenCalled();
  });

  test("리뷰를 남기면 목록 맨 위에 붙고, 한 번 쓴 사람에게는 폼이 사라진다", async () => {
    createReview.mockResolvedValue({ data: { id: 9, userId: 1, nickname: "레몬", rating: 4, content: "좋았어요", createdAt: "2026-12-23" } });
    render(<Harness loggedIn me={{ id: 1 }} />);

    userEvent.click(screen.getByRole("button", { name: "4점" }));
    userEvent.type(screen.getByPlaceholderText(/감상을 남겨보세요/), "좋았어요");
    userEvent.click(screen.getByRole("button", { name: "리뷰 남기기" }));

    await waitFor(() => expect(screen.getByText("좋았어요")).toBeInTheDocument());
    expect(createReview).toHaveBeenCalledWith("7", { rating: 4, content: "좋았어요" });
    expect(screen.queryByRole("button", { name: "리뷰 남기기" })).toBeNull();
  });

  test("서버가 거절하면 그 이유를 보여 준다", async () => {
    createReview.mockRejectedValue({ response: { data: { error: "이미 리뷰를 작성했습니다." } } });
    render(<Harness loggedIn me={{ id: 1 }} />);

    userEvent.click(screen.getByRole("button", { name: "5점" }));
    userEvent.click(screen.getByRole("button", { name: "리뷰 남기기" }));

    expect(await screen.findByText("이미 리뷰를 작성했습니다.")).toBeInTheDocument();
  });
});
