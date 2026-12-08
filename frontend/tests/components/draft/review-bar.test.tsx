import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import {
  ReviewChangesProvider,
  useShareReviewChanges,
} from "@/components/draft/review/review-changes-context";
import { ReviewBar } from "@/components/draft/review/review-bar";
import { ReviewProgressProvider } from "@/components/draft/review/review-progress-context";
import type { Droplet, ReviewChanges } from "@/types";

jest.mock("next/navigation", () => ({
  useParams: () => ({ lessonSlug: "one" }),
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));
jest.mock("@/components/draft/draft-status-bar", () => ({
  DraftStatusPill: () => <span>In review</span>,
}));
jest.mock("@/lib/requests/reviews");
jest.mock("sonner");

const droplet = {
  id: 3,
  name: "Intro",
  inReview: true,
  originalDropletId: 2,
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

const reviewer = { roles: [Role.ContentEditor] };
const changes: ReviewChanges = {
  liveCopy: true,
  lessons: [{ id: 1, title: "Edited lesson", change: "changed" }],
  removed: [],
};
function Share() {
  useShareReviewChanges(changes);
  return null;
}
const bar = (isAuthor = false, disabledReason?: string) => (
  <ReviewProgressProvider
    dropletId={3}
    round={1}
    reviewerId={9}
    lessons={lessons}
  >
    <ReviewChangesProvider>
      <Share />
      <ReviewBar
        droplet={droplet}
        reviewId={70}
        user={reviewer}
        isAuthor={isAuthor}
        disabledReason={disabledReason}
      />
    </ReviewChangesProvider>
  </ReviewProgressProvider>
);

describe("ReviewBar", () => {
  it("shows the status, who submitted, progress and the two decisions", () => {
    render(bar());

    expect(screen.getByText("In review")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Submitted by Ada Lovelace · Mon, Sep 28 · waiting 2 days",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Viewed 1 of 3 lessons")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Request changes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Approve & publish" }),
    ).toBeInTheDocument();
  });

  it("warns in the Approve dialog when lessons weren't viewed, and lists the changes", async () => {
    const user = userEvent.setup({
      advanceTimers: jest.advanceTimersByTime,
      pointerEventsCheck: 0,
    });
    render(bar());
    await user.click(screen.getByRole("button", { name: "Approve & publish" }));

    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByText("You've viewed 1 of 3 lessons.")).toBeVisible();
    expect(dialog.getByText("Edited lesson")).toBeVisible();
  });

  it("lists the changes from the layout's initial value with no Overview mounted", async () => {
    const user = userEvent.setup({
      advanceTimers: jest.advanceTimersByTime,
      pointerEventsCheck: 0,
    });
    render(
      <ReviewChangesProvider initial={changes}>
        <ReviewBar
          droplet={droplet}
          reviewId={70}
          user={reviewer}
          isAuthor={false}
        />
      </ReviewChangesProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Approve & publish" }));

    expect(
      within(screen.getByRole("alertdialog")).getByText("Edited lesson"),
    ).toBeVisible();
  });

  it("disables Approve & publish with the reason as its description", () => {
    render(bar(false, "Confirm the Overall Score to publish."));

    const approve = screen.getByRole("button", { name: "Approve & publish" });
    expect(approve).toBeDisabled();
    expect(approve).toHaveAccessibleDescription(
      "Confirm the Overall Score to publish.",
    );
    expect(
      screen.getByRole("button", { name: "Request changes" }),
    ).toBeEnabled();
  });

  it("pre-fills Request changes with the summary note", async () => {
    const user = userEvent.setup({
      advanceTimers: jest.advanceTimersByTime,
      pointerEventsCheck: 0,
    });
    render(bar());
    await user.click(screen.getByRole("button", { name: "Request changes" }));

    expect(screen.getByLabelText("Comment for the authors")).toHaveValue(
      "My note",
    );
  });

  it("shows no decisions to a co-author", () => {
    render(bar(true));
    expect(
      screen.queryByRole("button", { name: "Approve & publish" }),
    ).toBeNull();
  });

  it("counts nothing outside a provider and omits the line with no stamps", () => {
    render(
      <ReviewBar
        droplet={{ id: 3, name: "Intro" } as Droplet}
        reviewId={null}
        user={reviewer}
        isAuthor={false}
      />,
    );

    expect(screen.getByText("Viewed 0 of 0 lessons")).toBeInTheDocument();
    expect(screen.queryByText(/Submitted/)).not.toBeInTheDocument();
  });
});
