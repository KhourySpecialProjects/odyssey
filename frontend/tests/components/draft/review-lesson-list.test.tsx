import { render, screen, within } from "@testing-library/react";
import { ReviewLessonList } from "@/components/draft/review/review-lesson-list";
import { ReviewProgressProvider } from "@/components/draft/review/review-progress-context";
import { REVIEW_COPY } from "@/lib/review-progress";
import type { ReviewChanges } from "@/types";

jest.mock("next/navigation", () => ({ useParams: () => ({}) }));

const lessons = [
  { id: 1, name: "One", slug: "one", orderIndex: 0 },
  { id: 2, name: "Two", slug: "two", orderIndex: 1 },
  { id: 3, name: "Three", slug: "three", orderIndex: 2 },
];
const changes: ReviewChanges = {
  liveCopy: true,
  lessons: [
    { id: 1, title: "One", change: "unchanged" },
    { id: 2, title: "Two", change: "changed" },
    { id: 3, title: "Three", change: "added" },
  ],
  removed: [
    { id: 8, title: "Old" },
    { id: 9, title: "Older" },
  ],
};

const show = (
  props: Partial<React.ComponentProps<typeof ReviewLessonList>> = {},
) =>
  render(
    <ReviewProgressProvider
      dropletId={3}
      round={1}
      reviewerId={9}
      lessons={lessons}
    >
      <ReviewLessonList
        slug="intro"
        lessons={lessons}
        changes={null}
        {...props}
      />
    </ReviewProgressProvider>,
  );

const rows = () => screen.getAllByRole("listitem");

beforeEach(() => localStorage.clear());

describe("ReviewLessonList", () => {
  it("lists the lessons in order, each opening in Read mode", () => {
    show();

    expect(
      rows().map((r) => within(r).getByRole("link").getAttribute("href")),
    ).toEqual([
      "/draft/d/intro/one?view=read",
      "/draft/d/intro/two?view=read",
      "/draft/d/intro/three?view=read",
    ]);
    expect(rows()[0]).toHaveTextContent("One");
    expect(screen.getAllByText(REVIEW_COPY.notViewed)).toHaveLength(3);
  });

  it("orders rows and the start link by orderIndex, not relation order", () => {
    show({ lessons: [lessons[2], lessons[0], lessons[1]] });

    expect(rows().map((r) => r.textContent)).toEqual([
      expect.stringContaining("One"),
      expect.stringContaining("Two"),
      expect.stringContaining("Three"),
    ]);
    expect(screen.getByRole("link", { name: "Start reading" })).toHaveAttribute(
      "href",
      "/draft/d/intro/one?view=read",
    );
  });

  it("marks viewed lessons and starts at the first unviewed one", () => {
    localStorage.setItem("review-viewed:3:1:9", "[1]");
    show();

    expect(within(rows()[0]).getByText("Viewed")).toBeInTheDocument();
    expect(within(rows()[1]).getByText("Not viewed yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start reading" })).toHaveAttribute(
      "href",
      "/draft/d/intro/two?view=read",
    );
  });

  it("starts at the first lesson once all are viewed, and hides Start with no lessons", () => {
    localStorage.setItem("review-viewed:3:1:9", "[1,2,3]");
    const { unmount } = show();
    expect(screen.getByRole("link", { name: "Start reading" })).toHaveAttribute(
      "href",
      "/draft/d/intro/one?view=read",
    );
    unmount();

    show({ lessons: [] });
    expect(
      screen.queryByRole("link", { name: "Start reading" }),
    ).not.toBeInTheDocument();
  });

  it("chips changed and added lessons of a live copy, and lists the removed ones", () => {
    show({ changes });

    expect(
      within(rows()[0]).queryByText(REVIEW_COPY.changed),
    ).not.toBeInTheDocument();
    expect(
      within(rows()[1]).getByText(REVIEW_COPY.changed),
    ).toBeInTheDocument();
    expect(
      within(rows()[2]).getByText(REVIEW_COPY.changed),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Removed in this edit: Old, Older"),
    ).toBeInTheDocument();
  });

  it("shows no chip or removed line when it is not a live copy", () => {
    show({ changes: { ...changes, liveCopy: false, removed: [] } });

    expect(screen.queryByText(REVIEW_COPY.changed)).not.toBeInTheDocument();
    expect(screen.queryByText(/Removed in this edit/)).not.toBeInTheDocument();
  });
});
