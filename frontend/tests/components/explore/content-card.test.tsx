import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DropletContentCard } from "@/components/explore/content-card";
import { coverArtGeometry } from "@/lib/cover-art";
import { favoriteDroplet } from "@/lib/requests/droplet";
import type { Droplet } from "@/types";

jest.mock("@/lib/requests/droplet", () => ({
  favoriteDroplet: jest.fn().mockResolvedValue({ success: true }),
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const droplet = (over: Record<string, unknown> = {}) =>
  ({
    id: 1,
    slug: "intro",
    name: "Intro to Python",
    description: "<p>Learn the basics</p>",
    type: "skill",
    focusArea: "technical",
    difficulty: "beginner",
    status: "published",
    averageRating: 4.2,
    tags: [{ id: 1, name: "Python", slug: "python" }],
    lessons: [
      { id: 10, name: "Setup", slug: "setup", orderIndex: 0 },
      { id: 11, name: "Loops", slug: "loops", orderIndex: 1 },
      { id: 12, name: "Functions", slug: "functions", orderIndex: 2 },
    ],
    ...over,
  }) as unknown as Droplet;

const renderCard = (props = {}, d = droplet()) =>
  render(
    <ul>
      <DropletContentCard droplet={d} {...props} />
    </ul>,
  );

describe("DropletContentCard", () => {
  it("draws the emblem as a mask from the data URL", () => {
    const url = "data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C%2Fsvg%3E";
    renderCard({ emblemUrl: url });
    const emblem = screen.getByTestId("card-emblem");
    expect(emblem).toHaveAttribute("mask", expect.stringMatching(/^url\(#/));
    expect(
      screen.getByTestId("card-cover").querySelector("image"),
    ).toHaveAttribute("href", url);
    expect(screen.queryByTestId("card-focus-icon")).not.toBeInTheDocument();
    expect(screen.getByTestId("card-cover")).toHaveClass("cov-technical-skill");
  });

  it("rings the island's white badge disc in badge blue", () => {
    renderCard();
    expect(screen.getByTestId("badge-disc")).toHaveAttribute(
      "stroke",
      "#2d7597",
    );
  });

  it("falls back to a focus-area icon without a badge", () => {
    renderCard();
    expect(screen.getByTestId("card-focus-icon")).toBeInTheDocument();
    expect(screen.queryByTestId("card-emblem")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows the title link, type and meta", () => {
    renderCard();
    expect(
      screen.getByRole("link", { name: "Intro to Python" }),
    ).toHaveAttribute("href", "/d/intro");
    expect(screen.getByText("Skill")).toBeInTheDocument();
    expect(screen.getByText(/3 lessons · Beginner/)).toBeInTheDocument();
    expect(screen.getByText(/4\.2/)).toBeInTheDocument();
  });

  it("says when there are no ratings", () => {
    renderCard({}, droplet({ averageRating: 0 }));
    expect(screen.getByText("No ratings yet")).toBeInTheDocument();
  });

  it("shows two tags then +n", () => {
    const tags = [1, 2, 3, 4].map((n) => ({
      id: n,
      name: `T${n}`,
      slug: `t${n}`,
    }));
    renderCard({}, droplet({ tags }));
    expect(screen.getByText("T1")).toBeInTheDocument();
    expect(screen.getByText("T2")).toBeInTheDocument();
    expect(screen.queryByText("T3")).not.toBeInTheDocument();
    expect(screen.getByLabelText("2 more tags")).toHaveTextContent("+2");
  });

  it("shows progress and the next lesson when enrolled", () => {
    renderCard({ isEnrolled: true, completedLessonIds: [10] });
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    expect(screen.getByText("1 of 3 lessons")).toBeInTheDocument();
    expect(screen.getByText("Next: Loops")).toBeInTheDocument();
  });

  it("shows Completed instead of the bar when finished", () => {
    renderCard({ isEnrolled: true, completedLessonIds: [10, 11, 12] });
    expect(screen.getByText("✓ Completed")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("shows no footer when not enrolled", () => {
    renderCard({ completedLessonIds: [10] });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("keeps the heart's label and behaviour", async () => {
    renderCard({ canFavorite: true });
    fireEvent.click(screen.getByRole("button", { name: "Favorite" }));
    await waitFor(() => expect(favoriteDroplet).toHaveBeenCalledWith(1, true));
  });

  it("hides the heart when signed out", () => {
    renderCard();
    expect(
      screen.queryByRole("button", { name: "Favorite" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the glyph un-mirrored even when the chart is flipped", () => {
    const flipped = Array.from({ length: 50 }, (_, i) => `s${i}`).find(
      (slug) =>
        coverArtGeometry({
          slug,
          progress: { enrolled: false, complete: false, pct: 0 },
        }).flip,
    ) as string;
    renderCard({}, droplet({ slug: flipped }));
    const cover = screen.getByTestId("card-cover");
    expect(cover.querySelector("g[transform]")).not.toBeNull();
    expect(screen.getByTestId("cover-glyph")).not.toHaveAttribute("transform");
    expect(
      screen.getByTestId("cover-glyph").closest("g[transform]"),
    ).toBeNull();
  });

  it("shows the boat in progress and a flag when finished", () => {
    renderCard({ isEnrolled: true, completedLessonIds: [10] });
    expect(screen.getByTestId("cover-boat")).toBeInTheDocument();
    expect(screen.queryByTestId("cover-flag")).not.toBeInTheDocument();
  });

  it("draws the boat with two sails and a hull on a fully dotted route", () => {
    for (const completedLessonIds of [[], [10], [10, 11, 12]]) {
      const { unmount } = renderCard({ isEnrolled: true, completedLessonIds });
      expect(screen.queryByTestId("cover-route-done")).not.toBeInTheDocument();
      expect(screen.getByTestId("cover-route")).toHaveAttribute(
        "stroke-dasharray",
      );
      if (completedLessonIds.length < 3) {
        expect(
          screen.getByTestId("cover-boat").querySelectorAll("path"),
        ).toHaveLength(3);
      }
      unmount();
    }
  });

  it("flies a flag on a finished droplet and drops the boat", () => {
    renderCard({ isEnrolled: true, completedLessonIds: [10, 11, 12] });
    expect(screen.getByTestId("cover-flag")).toBeInTheDocument();
    expect(screen.queryByTestId("cover-boat")).not.toBeInTheDocument();
  });
});
