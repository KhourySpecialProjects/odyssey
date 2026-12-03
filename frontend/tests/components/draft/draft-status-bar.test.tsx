import { act, render, screen } from "@testing-library/react";
import {
  SaveStateProvider,
  useSaveTracker,
} from "@/components/draft/save-state-context";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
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

  it("hides the pill but keeps the banner when hidePill is set", () => {
    feedback = sent;
    render(
      <DraftStatusBar
        droplet={{ status: "draft", inReview: false } as any}
        user={{ roles: [] } as any}
        isAuthor
        hidePill
      />,
    );
    expect(screen.queryByText(STATUS_LABEL.changes)).toBeNull();
    expect(screen.getByText(/Changes requested by/)).toBeInTheDocument();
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

describe("save state", () => {
  let tracker: ReturnType<typeof useSaveTracker>;
  function Driver() {
    tracker = useSaveTracker();
    return null;
  }
  const renderSaving = (droplet: object = {}, isAuthor = true) =>
    render(
      <SaveStateProvider>
        <Driver />
        <DraftStatusBar
          droplet={{ status: "draft", inReview: false, ...droplet } as any}
          user={{ roles: [AuthorizedUserRoleTitle.ContentCreator] } as any}
          isAuthor={isAuthor}
        />
      </SaveStateProvider>,
    );

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 0, 1, 16, 42));
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.useRealTimers());

  it("walks idle, saving, saved without announcing", async () => {
    renderSaving();
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
    act(() => tracker.change("k"));
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    await act(() => tracker.run("k", async () => "saved"));
    expect(screen.getByText("Saved 4:42 PM")).toBeInTheDocument();
    expect(screen.getByRole("status", { hidden: true })).toBeEmptyDOMElement();
  });

  it("shows Retry on failure, moves focus on click and announces both ways", async () => {
    renderSaving();
    const retry = jest.fn();
    act(() => {
      tracker.change("k");
      tracker.setRetry("k", retry);
    });
    await act(() => tracker.run("k", async () => "failed"));
    const live = screen.getByText("Couldn't save your changes.");
    expect(live).toHaveAttribute("role", "status");
    expect(screen.getByText("Couldn't save")).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: "Retry" }).click());
    expect(retry).toHaveBeenCalled();
    expect(screen.getByText("Couldn't save")).toHaveFocus();
    await act(() => tracker.run("k", async () => "saved"));
    expect(live).toHaveTextContent("Your changes are saved.");
  });

  it("announces recovery only once a save succeeds, not when one starts", async () => {
    renderSaving();
    act(() => tracker.change("k"));
    await act(() => tracker.run("k", async () => "failed"));
    act(() => tracker.change("k"));
    const live = screen.getByRole("status", { hidden: true });
    expect(live).toBeEmptyDOMElement();
    await act(() => tracker.run("k", async () => "saved"));
    expect(live).toHaveTextContent("Your changes are saved.");
  });

  it.each([
    ["a failed first run", false],
    ["a failed run after an earlier success", true],
  ])(
    "does not announce recovery when a clear follows %s",
    async (_n, earlier) => {
      renderSaving();
      const live = screen.getByRole("status", { hidden: true });
      if (earlier) {
        act(() => tracker.change("k"));
        await act(() => tracker.run("k", async () => "saved"));
        act(() => jest.advanceTimersByTime(60_000));
      }
      act(() => tracker.change("k"));
      await act(() => tracker.run("k", async () => "failed"));
      expect(live).toHaveTextContent("Couldn't save your changes.");
      act(() => tracker.clear("k"));
      expect(screen.queryByText("Couldn't save")).toBeNull();
      expect(live).toBeEmptyDOMElement();
    },
  );

  it("announces recovery when a newer save follows an earlier success", async () => {
    renderSaving();
    act(() => tracker.change("k"));
    await act(() => tracker.run("k", async () => "saved"));
    act(() => jest.advanceTimersByTime(60_000));
    act(() => tracker.change("k"));
    await act(() => tracker.run("k", async () => "failed"));
    act(() => jest.advanceTimersByTime(60_000));
    await act(() => tracker.run("k", async () => "saved"));
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent(
      "Your changes are saved.",
    );
  });

  it("shows no save state to a frozen author", () => {
    renderSaving({ inReview: true });
    expect(screen.queryByText("All changes saved")).toBeNull();
    expect(screen.getByText("In review")).toBeInTheDocument();
  });
});
