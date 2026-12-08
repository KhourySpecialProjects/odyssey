import { render, screen, within } from "@testing-library/react";
import {
  ReviewQueueTable,
  waitingText,
} from "@/components/review/review-queue-table";
import type { Droplet } from "@/types";

const NOW = new Date("2026-12-07T15:00:00.000Z");

const droplet = (over: Partial<Droplet> = {}) =>
  ({
    id: 1,
    name: "Intro to Git",
    slug: "intro-to-git",
    type: "droplet",
    focusArea: "technical",
    lessons: [{ id: 1 }, { id: 2 }, { id: 3 }],
    submittedAt: "2026-12-04T15:00:00.000Z",
    submittedBy: { id: 9, firstName: "Ada", lastName: null },
    ...over,
  }) as unknown as Droplet;

describe("waitingText", () => {
  it("reads under a day, 1 day and n days", () => {
    expect(waitingText("2026-12-07T01:00:00.000Z", NOW)).toBe("Under a day");
    expect(waitingText("2026-12-06T14:00:00.000Z", NOW)).toBe("1 day");
    expect(waitingText("2026-12-04T14:00:00.000Z", NOW)).toBe("3 days");
  });
});

describe("ReviewQueueTable", () => {
  it("is named by the heading it is labelled by", () => {
    render(
      <>
        <h2 id="q">Submitted for review</h2>
        <ReviewQueueTable now={NOW} drafts={[droplet()]} labelledBy="q" />
      </>,
    );
    expect(
      screen.getByRole("table", { name: "Submitted for review" }),
    ).toBeInTheDocument();
  });

  it("lists the newest submission first", () => {
    render(
      <ReviewQueueTable
        now={NOW}
        drafts={[
          droplet({
            id: 1,
            name: "Older",
            submittedAt: "2026-12-01T12:00:00Z",
          }),
          droplet({
            id: 2,
            name: "Newest",
            submittedAt: "2026-12-06T12:00:00Z",
          }),
          droplet({
            id: 3,
            name: "Middle",
            submittedAt: "2026-12-03T12:00:00Z",
          }),
        ]}
      />,
    );
    const links = screen.getAllByRole("link").map((l) => l.textContent);
    expect(links).toEqual(["Newest", "Middle", "Older"]);
  });

  it("falls back to updatedAt when there is no submittedAt", () => {
    render(
      <ReviewQueueTable
        now={NOW}
        drafts={[
          droplet({
            id: 1,
            name: "A",
            submittedAt: null,
            updatedAt: "2026-12-01T12:00:00Z",
          }),
          droplet({
            id: 2,
            name: "B",
            submittedAt: null,
            updatedAt: "2026-12-05T12:00:00Z",
          }),
        ]}
      />,
    );
    expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "B",
      "A",
    ]);
  });

  it("links the title to the draft review screen and shows the row details", () => {
    render(<ReviewQueueTable now={NOW} drafts={[droplet()]} />);
    expect(screen.getByRole("link", { name: "Intro to Git" })).toHaveAttribute(
      "href",
      "/draft/d/intro-to-git",
    );
    const row = screen.getAllByRole("row")[1];
    expect(row).toHaveTextContent("Droplet · Technical · 3 lessons");
    expect(row).toHaveTextContent("Ada");
    expect(row).not.toHaveTextContent("null");
    expect(row).toHaveTextContent("Dec 4, 2026");
    expect(row).toHaveTextContent("3 days");
    expect(within(row).getByText("In review")).toBeInTheDocument();
  });

  it("marks an [EDIT] draft as a live copy edit", () => {
    render(
      <ReviewQueueTable
        now={NOW}
        drafts={[
          droplet({ id: 1, name: "[EDIT] Intro to Git", originalDropletId: 5 }),
          droplet({ id: 2, name: "Plain" }),
        ]}
      />,
    );
    expect(screen.getAllByText(/live copy edit/)).toHaveLength(1);
  });

  it("hides Submitted by, Submitted and Waiting below 640px", () => {
    render(<ReviewQueueTable now={NOW} drafts={[droplet()]} />);
    for (const name of ["Submitted by", "Submitted", "Waiting"]) {
      expect(screen.getByRole("columnheader", { name })).toHaveClass(
        "max-sm:hidden",
      );
    }
    expect(screen.getByRole("columnheader", { name: "Draft" })).not.toHaveClass(
      "max-sm:hidden",
    );
    const cells = screen.getAllByRole("cell");
    expect(cells[1]).toHaveClass("max-sm:hidden");
    expect(cells[2]).toHaveClass("max-sm:hidden");
    expect(cells[3]).toHaveClass("max-sm:hidden");
    expect(cells[4]).not.toHaveClass("max-sm:hidden");
  });
});
