import { render, screen } from "@testing-library/react";
import { commentTime } from "@/lib/review-comments";
import { AwaitingReplyList } from "@/components/review/awaiting-reply-list";

const row = (over = {}) => ({
  dropletId: 1,
  name: "Intro to Git",
  slug: "intro-to-git",
  threads: 1,
  lastReplyAt: "2026-01-01T12:00:00.000Z",
  ...over,
});

describe("AwaitingReplyList", () => {
  it("renders nothing for an empty list", () => {
    const { container } = render(<AwaitingReplyList rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a table row linking to the draft with its thread count", () => {
    render(<AwaitingReplyList rows={[row()]} />);
    expect(
      screen.getByRole("heading", { name: "Waiting on you" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("columnheader").map((th) => th.textContent),
    ).toEqual(["Draft", "Last reply"]);
    expect(
      screen.getByRole("table", { name: "Waiting on you" }),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Intro to Git" });
    expect(link).toHaveAttribute("href", "/draft/d/intro-to-git");
    const tr = screen.getAllByRole("row")[1];
    expect(tr).toHaveTextContent("1 thread waiting on you");
    expect(tr).toHaveTextContent("Last reply");
    expect(tr).not.toHaveTextContent("Reply waiting");
  });

  it("shows the reply time after mount, with the ISO string as dateTime", () => {
    const { container } = render(<AwaitingReplyList rows={[row()]} />);
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("datetime", "2026-01-01T12:00:00.000Z");
    expect(time?.textContent).toBe(commentTime("2026-01-01T12:00:00.000Z"));
  });

  it("pluralises threads and omits the time when unknown", () => {
    render(
      <AwaitingReplyList rows={[row({ threads: 2, lastReplyAt: null })]} />,
    );
    const tr = screen.getAllByRole("row")[1];
    expect(tr).toHaveTextContent("2 threads waiting on you");
    expect(tr).not.toHaveTextContent("Last reply");
    expect(tr).toHaveTextContent("—");
  });
});
