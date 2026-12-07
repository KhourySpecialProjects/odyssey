import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { toast } from "sonner";
import {
  DECISION_COPY,
  ReviewDecision,
  type ReviewDecisionProps,
} from "@/components/draft/review/review-decision";
import { publishWithReview, sendFeedback } from "@/lib/requests/reviews";
import type { ReviewChanges, ReviewLessonChange } from "@/types";

const user = userEvent.setup({ pointerEventsCheck: 0 });

const push = jest.fn();
const refresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
}));
jest.mock("@/lib/requests/reviews");
jest.mock("sonner");

const base: ReviewDecisionProps = {
  droplet: {
    id: 3,
    name: "Intro",
    inReview: true,
    originalDropletId: undefined,
  },
  user: { roles: [Role.ContentEditor] },
  isAuthor: false,
};
const setup = (over: Partial<ReviewDecisionProps> = {}) =>
  render(<ReviewDecision {...base} {...over} />);
const approveBtn = () =>
  screen.getByRole("button", { name: DECISION_COPY.approve });
const requestBtn = () =>
  screen.getByRole("button", { name: DECISION_COPY.requestChanges });
const published = {
  ok: true,
  data: { slug: "slug", reviewId: 1, dropletId: 3 },
};

beforeEach(() => {
  jest.clearAllMocks();
});

it.each([
  ["a co-author Content Editor", { isAuthor: true }],
  [
    "a co-author System Admin",
    { isAuthor: true, user: { roles: [Role.SysAdmin] } },
  ],
  ["a non-reviewer Faculty member", { user: { roles: [Role.Faculty] } }],
  [
    "a droplet not in review",
    { droplet: { ...base.droplet, inReview: false } },
  ],
])("renders nothing for %s", (_n, over) => {
  const { container } = setup(over as Partial<ReviewDecisionProps>);
  expect(container).toBeEmptyDOMElement();
});

describe("Approve & publish", () => {
  it("opens with Cancel focused, then publishes and opens the droplet", async () => {
    jest.mocked(publishWithReview).mockResolvedValue(published as never);
    setup();
    await user.click(approveBtn());

    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(screen.getByText(DECISION_COPY.approveNew)).toBeVisible();
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: DECISION_COPY.approve,
      }),
    );

    await waitFor(() => expect(push).toHaveBeenCalledWith("/d/slug"));
    expect(publishWithReview).toHaveBeenCalledWith(3);
    expect(toast.success).toHaveBeenCalledWith(DECISION_COPY.published);
  });

  it.each([
    ["failed", false],
    ["conflict", true],
  ])("stays open and toasts on %s", async (error, refreshes) => {
    jest
      .mocked(publishWithReview)
      .mockResolvedValue({ ok: false, error, data: null } as never);
    setup();
    await user.click(approveBtn());
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: DECISION_COPY.approve,
      }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(DECISION_COPY.publishFailed),
    );
    expect(screen.getByRole("alertdialog")).toBeVisible();
    expect(push).not.toHaveBeenCalled();
    expect(refresh.mock.calls.length > 0).toBe(refreshes);
  });

  it("opens /my-content when there is no slug", async () => {
    jest.mocked(publishWithReview).mockResolvedValue({
      ok: true,
      data: { slug: null, reviewId: 1, dropletId: 3 },
    } as never);
    setup();
    await user.click(approveBtn());
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: DECISION_COPY.approve,
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/my-content"));
  });

  it("toasts and stays open when the action throws", async () => {
    jest.mocked(publishWithReview).mockRejectedValue(new Error("network"));
    setup();
    await user.click(approveBtn());
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: DECISION_COPY.approve,
      }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(DECISION_COPY.publishFailed),
    );
    expect(screen.getByRole("alertdialog")).toBeVisible();
  });

  it("describes a live copy", async () => {
    setup({ droplet: { ...base.droplet, originalDropletId: 9 } });
    await user.click(approveBtn());
    expect(screen.getByText(DECISION_COPY.approveLive)).toBeVisible();
  });

  it("is disabled, and described, when there is a reason", () => {
    setup({ disabledReason: "Confirm scores", disabledReasonId: "why" });
    expect(approveBtn()).toBeDisabled();
    expect(approveBtn()).toHaveAttribute("aria-describedby", "why");
  });
});

describe("Request changes", () => {
  const submit = () =>
    within(screen.getByRole("dialog")).getByRole("button", {
      name: DECISION_COPY.requestChanges,
    });

  it("pre-fills the note, refuses a blank one, then sends it trimmed", async () => {
    jest
      .mocked(sendFeedback)
      .mockResolvedValue({ ok: true, data: { reviewId: 1 } } as never);
    setup({ initialNote: "Draft" });
    await user.click(requestBtn());
    const field = screen.getByLabelText(DECISION_COPY.commentLabel);
    expect(field).toHaveValue("Draft");

    await user.clear(field);
    await user.type(field, "   ");
    await user.click(submit());
    expect(screen.getByText(DECISION_COPY.commentError)).toBeVisible();
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(sendFeedback).not.toHaveBeenCalled();

    await user.type(field, "  fix this  ");
    await user.click(submit());
    await waitFor(() => expect(push).toHaveBeenCalledWith("/review"));
    expect(sendFeedback).toHaveBeenCalledWith(3, "fix this");
    expect(toast.success).toHaveBeenCalledWith(DECISION_COPY.feedbackSent);
  });

  it("disables both buttons while sending and stays open on failure", async () => {
    let finish: (v: unknown) => void = () => {};
    jest
      .mocked(sendFeedback)
      .mockReturnValue(new Promise((r) => (finish = r)) as never);
    setup({ initialNote: "Note" });
    await user.click(requestBtn());
    await user.click(submit());

    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: DECISION_COPY.sending }),
    ).toBeDisabled();

    finish({ ok: false, error: "failed", data: null });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(DECISION_COPY.feedbackFailed),
    );
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  it.each([
    [
      "rejects",
      () => jest.mocked(sendFeedback).mockRejectedValue(new Error("x")),
      false,
    ],
    [
      "conflicts",
      () =>
        jest.mocked(sendFeedback).mockResolvedValue({
          ok: false,
          error: "conflict",
          data: null,
        } as never),
      true,
    ],
  ])(
    "toasts, stays open and handles refresh when it %s",
    async (_n, arrange, refreshes) => {
      arrange();
      setup({ initialNote: "Note" });
      await user.click(requestBtn());
      await user.click(submit());
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(DECISION_COPY.feedbackFailed),
      );
      expect(screen.getByRole("dialog")).toBeVisible();
      expect(refresh.mock.calls.length > 0).toBe(refreshes);
    },
  );
});

describe("what goes live and the viewed warning", () => {
  const lesson = (
    id: number,
    title: string,
    change: ReviewLessonChange["change"],
  ) => ({
    id,
    title,
    change,
  });
  const live = (over: Partial<ReviewChanges>) =>
    ({ liveCopy: true, lessons: [], removed: [], ...over }) as ReviewChanges;
  const dialog = async (over: Partial<ReviewDecisionProps>) => {
    setup(over);
    await user.click(approveBtn());
    return within(screen.getByRole("alertdialog"));
  };

  it.each([
    [
      "a live copy with mixed changes",
      live({
        lessons: [
          lesson(1, "Edited one", "changed"),
          lesson(2, "Brand new", "added"),
          lesson(3, "Same as before", "unchanged"),
        ],
        removed: [{ id: 4, title: "Dropped" }],
      }),
      ["Changed", "Edited one", "Added", "Brand new", "Removed", "Dropped"],
      ["Same as before"],
    ],
    [
      "a live copy with no changes",
      live({ lessons: [lesson(1, "Same", "unchanged")] }),
      [DECISION_COPY.noChanges],
      ["Changed", "Added", "Removed"],
    ],
    [
      "a new droplet with 1 lesson",
      { liveCopy: false, lessons: [lesson(1, "Only", "added")], removed: [] },
      ["1 lesson goes live."],
      ["Only"],
    ],
    [
      "a new droplet with 3 lessons",
      {
        liveCopy: false,
        lessons: [1, 2, 3].map((i) => lesson(i, `L${i}`, "added")),
        removed: [],
      },
      ["3 lessons go live."],
      ["L1"],
    ],
  ])("lists %s", async (_n, changes, shown, hidden) => {
    const d = await dialog({ changes: changes as ReviewChanges });
    shown.forEach((t) => expect(d.getByText(t)).toBeVisible());
    hidden.forEach((t) => expect(d.queryByText(t)).toBeNull());
  });

  it("lists nothing when changes is null", async () => {
    const d = await dialog({ changes: null });
    expect(d.getByText(DECISION_COPY.approveNew)).toBeVisible();
    expect(d.queryByRole("list")).toBeNull();
    expect(d.queryByText(/go live|No lessons/)).toBeNull();
  });

  it("decides the list from changes.liveCopy, not originalDropletId", async () => {
    const d = await dialog({
      droplet: { ...base.droplet, originalDropletId: 9 },
      changes: { liveCopy: false, lessons: [], removed: [] },
    });
    expect(d.getByText("No lessons go live.")).toBeVisible();
  });

  it.each([
    [2, 5, true],
    [5, 5, false],
  ])(
    "viewed %i of %i: warning %s, Approve stays enabled",
    async (n, total, warns) => {
      const d = await dialog({ viewed: { viewed: n, total } });
      const text = `You've viewed ${n} of ${total} lessons.`;
      if (warns) expect(d.getByText(text)).toBeVisible();
      else expect(d.queryByText(text)).toBeNull();
      expect(
        d.getByRole("button", { name: DECISION_COPY.approve }),
      ).toBeEnabled();
      expect(approveBtn()).toBeEnabled();
    },
  );
});
