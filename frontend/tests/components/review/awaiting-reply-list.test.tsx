import { render, screen, within } from "@testing-library/react";
import { commentTime } from "@/lib/review-comments";
import { AwaitingReplyList } from "@/components/review/awaiting-reply-list";
import type { AwaitingReply } from "@/lib/requests/reviews";

const NOW = new Date("2026-01-04T12:00:00.000Z");

const row = (over: Partial<AwaitingReply> = {}): AwaitingReply => ({
  dropletId: 1,
  name: "Intro to Git",
  slug: "intro-to-git",
  type: "skill",
  focusArea: "technical",
  threads: 1,
  lastReplyAt: "2026-01-01T12:00:00.000Z",
  repliedBy: { id: 5, firstName: "Ada", lastName: "Lovelace" },
  ...over,
});

const cells = (r: AwaitingReply) => {
  render(<AwaitingReplyList rows={[r]} now={NOW} />);
  return within(screen.getAllByRole("row")[1])
    .getAllByRole("cell")
    .map((td) => td.textContent);
};

describe("AwaitingReplyList", () => {
  it("renders nothing for an empty list", () => {
    const { container } = render(<AwaitingReplyList rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("uses the queue's five columns, in a table named by its heading", () => {
    render(<AwaitingReplyList rows={[row()]} now={NOW} />);
    expect(
      screen.getByRole("table", { name: "Waiting on you" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("columnheader").map((th) => th.textContent),
    ).toEqual(["Draft", "Replied by", "Last reply", "Waiting", "Status"]);
    expect(screen.getByRole("link", { name: "Intro to Git" })).toHaveAttribute(
      "href",
      "/draft/d/intro-to-git",
    );
  });

  it("fills each cell: meta, replier, reply time, wait and status", () => {
    expect(cells(row())).toEqual([
      "Intro to GitSkill · Technical · 1 thread waiting on you",
      "ALAda Lovelace",
      commentTime("2026-01-01T12:00:00.000Z"),
      "3 days",
      "Changes requested",
    ]);
  });

  it("shows dashes when the replier and time are unknown", () => {
    const out = cells(
      row({ threads: 2, lastReplyAt: null, repliedBy: null, type: null }),
    );
    expect(out.slice(0, 4)).toEqual([
      "Intro to GitTechnical · 2 threads waiting on you",
      "—",
      "—",
      "—",
    ]);
  });
});
