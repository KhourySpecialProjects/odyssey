import { render, screen } from "@testing-library/react";
import { useParams } from "next/navigation";
import {
  ReviewProgressProvider,
  useReviewProgress,
} from "@/components/draft/review/review-progress-context";

jest.mock("next/navigation", () => ({ useParams: jest.fn() }));

const lessons = [
  { id: 1, slug: "one" },
  { id: 2, slug: "two" },
  { id: 3, slug: "three" },
];

function Count() {
  const progress = useReviewProgress();
  return (
    <p>{progress ? `${progress.viewedCount} of ${progress.total}` : "none"}</p>
  );
}

const renderProvider = (list = lessons) =>
  render(
    <ReviewProgressProvider
      dropletId={3}
      round={1}
      reviewerId={9}
      lessons={list}
    >
      <Count />
    </ReviewProgressProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

describe("ReviewProgressProvider", () => {
  it("marks the lesson from the route and counts it", () => {
    jest.mocked(useParams).mockReturnValue({ lessonSlug: "two" });
    renderProvider();
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
    expect(localStorage.getItem("review-viewed:3:1:9")).toBe("[2]");
  });

  it("marks nothing on the overview", () => {
    jest.mocked(useParams).mockReturnValue({});
    renderProvider();
    expect(screen.getByText("0 of 3")).toBeInTheDocument();
  });

  it("does not count an id that left the droplet", () => {
    localStorage.setItem("review-viewed:3:1:9", "[1,99]");
    jest.mocked(useParams).mockReturnValue({});
    renderProvider();
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
  });

  it("is null outside the provider", () => {
    render(<Count />);
    expect(screen.getByText("none")).toBeInTheDocument();
  });
});
