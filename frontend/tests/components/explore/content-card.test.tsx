import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DropletContentCard } from "@/components/explore/content-card";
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
    expect(emblem).toHaveClass("cov-emblem");
    expect(emblem.style.getPropertyValue("--emblem")).toBe(`url("${url}")`);
    expect(screen.queryByTestId("card-focus-icon")).not.toBeInTheDocument();
    expect(screen.getByTestId("card-cover")).toHaveClass("cov-data");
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
});
