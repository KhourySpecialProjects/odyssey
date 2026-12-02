import { render, screen } from "@testing-library/react";
import { ReviewBar } from "@/components/draft/review/review-bar";
import { ReviewProgressProvider } from "@/components/draft/review/review-progress-context";
import type { Droplet } from "@/types";

jest.mock("next/navigation", () => ({
  useParams: () => ({ lessonSlug: "one" }),
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));
jest.mock("@/components/draft/draft-status-bar", () => ({
  DraftStatusPill: () => <span>In review</span>,
}));
jest.mock("@/components/draft/metadata/content-action-button", () => ({
  ContentActionButton: ({
    actionType,
    buttonText,
    variant,
    initialNote,
  }: {
    actionType: string;
    buttonText: string;
    variant: string;
    initialNote?: string;
  }) => (
    <button
      data-action={actionType}
      data-variant={variant}
      data-note={initialNote ?? ""}
    >
      {buttonText}
    </button>
  ),
}));

const droplet = {
  id: 3,
  name: "Intro",
  submittedAt: "2026-09-28T09:00:00-04:00",
  submittedBy: { id: 1, firstName: "Ada", lastName: "Lovelace" },
} as unknown as Droplet;

const lessons = [
  { id: 1, slug: "one" },
  { id: 2, slug: "two" },
  { id: 3, slug: "three" },
];

beforeEach(() => {
  localStorage.clear();
  jest.useFakeTimers().setSystemTime(new Date("2026-09-30T14:00:00-04:00"));
  localStorage.setItem("review-note:70", "My note");
});
afterEach(() => jest.useRealTimers());

describe("ReviewBar", () => {
  it("shows the status, who submitted, progress and the two actions", () => {
    render(
      <ReviewProgressProvider
        dropletId={3}
        round={1}
        reviewerId={9}
        lessons={lessons}
      >
        <ReviewBar droplet={droplet} reviewId={70} />
      </ReviewProgressProvider>,
    );

    expect(screen.getByText("In review")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Submitted by Ada Lovelace · Mon, Sep 28 · waiting 2 days",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Viewed 1 of 3 lessons")).toBeInTheDocument();
    const request = screen.getByRole("button", { name: "Request changes" });
    expect(request).toHaveAttribute("data-action", "sendFeedback");
    expect(request).toHaveAttribute("data-variant", "outline");
    expect(request).toHaveAttribute("data-note", "My note");
    const approve = screen.getByRole("button", { name: "Approve & publish" });
    expect(approve).toHaveAttribute("data-action", "publishWithReview");
    expect(approve).toHaveAttribute("data-variant", "brand");
  });

  it("counts nothing outside a provider and omits the line with no stamps", () => {
    render(
      <ReviewBar
        droplet={{ id: 3, name: "Intro" } as Droplet}
        reviewId={null}
      />,
    );

    expect(screen.getByText("Viewed 0 of 0 lessons")).toBeInTheDocument();
    expect(screen.queryByText(/Submitted/)).not.toBeInTheDocument();
  });
});
