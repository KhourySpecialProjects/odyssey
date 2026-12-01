import { render, screen } from "@testing-library/react";
import { DraftStatusBar } from "@/components/draft/draft-status-bar";
import {
  CHANGES_AUTHOR_HINT,
  LIVE_COPY_BODY,
  LIVE_COPY_TITLE,
  STATUS_LABEL,
} from "@/lib/draft-status";
import { mockReview } from "@/testing/mocks/reviewsMock";

let feedback: unknown = null;
jest.mock("@/components/draft/review/review-comments-context", () => ({
  useSharedSentFeedback: () => feedback,
}));

const sent = {
  review: {
    ...mockReview,
    state: "sent",
    reviewer: { firstName: "Ada", lastName: "Lovelace" },
    summaryNote: " Tighten lesson 2. ",
  },
  canAddress: true,
};

const renderBar = (droplet: object = {}) =>
  render(
    <DraftStatusBar
      droplet={{ status: "draft", inReview: false, ...droplet } as any}
      user={{ roles: [] } as any}
      isAuthor
    />,
  );

beforeEach(() => {
  feedback = null;
});

describe("DraftStatusBar", () => {
  it.each([
    ["draft", {}, null],
    ["review", { inReview: true }, null],
    ["changes", {}, sent],
    ["published", { status: "published" }, null],
    ["live", { originalDropletId: 3 }, null],
  ] as const)("pill shows the %s label", (key, droplet, fb) => {
    feedback = fb;
    renderBar(droplet);
    expect(screen.getByText(STATUS_LABEL[key])).toBeInTheDocument();
  });

  it("shows who requested changes, the note and the author hint", () => {
    feedback = sent;
    renderBar();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Changes requested by Ada Lovelace",
    );
    expect(screen.getByText("Tighten lesson 2.")).toBeInTheDocument();
    expect(screen.getByText(CHANGES_AUTHOR_HINT)).toBeInTheDocument();
  });

  it("omits the author hint for a reviewer", () => {
    feedback = { ...sent, canAddress: false };
    renderBar();
    expect(screen.queryByText(CHANGES_AUTHOR_HINT)).toBeNull();
  });

  it("shows the live copy banner on an edit draft", () => {
    renderBar({ originalDropletId: 3 });
    expect(screen.getByText(LIVE_COPY_TITLE)).toBeInTheDocument();
    expect(screen.getByText(LIVE_COPY_BODY)).toBeInTheDocument();
  });

  it("shows only the changes banner when both apply", () => {
    feedback = sent;
    renderBar({ originalDropletId: 3 });
    expect(screen.queryByText(LIVE_COPY_TITLE)).toBeNull();
    expect(screen.getByText(/Changes requested by/)).toBeInTheDocument();
  });

  it("shows no changes banner while in review", () => {
    feedback = sent;
    renderBar({ inReview: true });
    expect(screen.queryByText(/Changes requested by/)).toBeNull();
  });
});
