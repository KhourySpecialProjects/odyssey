import { render, screen, act, fireEvent } from "@testing-library/react";
import { LessonRenderer } from "@/components/draft/lesson/lesson-renderer";
import {
  SaveStateProvider,
  useSaveState,
  useSaveTracker,
} from "@/components/draft/save-state-context";
import { useRouter } from "next/navigation";
import { updateLesson } from "@/lib/requests/lesson";
import {
  acquireLessonLock,
  releaseLessonLock,
  heartbeatLessonLock,
  getLessonLockStatus,
  getCurrentAuthorizedUserId,
} from "@/lib/requests/lesson-lock";
import { REVIEW_FROZEN_ERROR } from "@/lib/review-roles";

jest.mock("@/lib/requests/lesson-lock", () => ({
  acquireLessonLock: jest.fn(),
  releaseLessonLock: jest.fn(),
  heartbeatLessonLock: jest.fn(),
  getLessonLockStatus: jest.fn(),
  getCurrentAuthorizedUserId: jest.fn(),
}));
jest.mock("@/lib/requests/lesson", () => ({
  updateLesson: jest.fn(),
  deleteLesson: jest.fn(),
  revalidateLesson: jest.fn().mockResolvedValue(undefined),
  getLatestLessonContent: jest.fn(),
}));
jest.mock("@/lib/requests/droplet", () => ({ getDropletBySlug: jest.fn() }));
jest.mock("@/components/ui/tiptap/lesson-name-input", () => ({
  LessonNameInput: () => <div />,
}));
jest.mock("@/components/draft/lesson/block_list", () => ({
  __esModule: true,
  default: () => <div data-testid="block-list" />,
}));
jest.mock("@/components/draft/lesson/delete-lesson", () => ({
  DeleteLessonButton: () => <button>Delete</button>,
}));
jest.mock("@/components/draft/lesson/blocknote-editor", () => ({
  BlockNoteEditor: ({ onChange }: { onChange: (c: unknown) => void }) => {
    let n = 0;
    return (
      <button onClick={() => onChange([{ text: `typed${++n}` }])}>type</button>
    );
  },
}));
jest.mock("@/lib/pyodide/pyodide-context", () => ({
  PyodideProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn(), info: jest.fn() },
}));
jest.mock("@/lib/utils", () => ({
  htmlToText: jest.fn((text) => text),
  cn: jest.fn((...args) => args.filter(Boolean).join(" ")),
}));

const lesson = (over: object = {}) =>
  ({
    id: 1,
    name: "Lesson",
    slug: "lesson",
    type: "standard",
    droplets: [],
    notes: "",
    orderIndex: 1,
    blocks: [],
    blocksV2: [{ text: "old" }],
    blocksVersion: "v2",
    ...over,
  }) as never;

let save: ReturnType<typeof useSaveState>;
let tracker: ReturnType<typeof useSaveTracker>;
function Probe() {
  save = useSaveState();
  tracker = useSaveTracker();
  return null;
}

const settle = () =>
  act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
const flushDebounce = () =>
  act(async () => {
    jest.advanceTimersByTime(2000);
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
const setup = async (over: object = {}) => {
  render(
    <SaveStateProvider>
      <Probe />
      <LessonRenderer lesson={lesson(over)} dropletSlug="d" />
    </SaveStateProvider>,
  );
  await settle();
};
const lock = (mine: boolean) => {
  (getLessonLockStatus as jest.Mock).mockResolvedValue({
    isLocked: !mine,
    lockedBy: mine ? null : { id: 9, firstName: "Ada", lastName: "Lovelace" },
    lockedAt: null,
    review: { inReview: false, isReviewer: false },
  });
  (acquireLessonLock as jest.Mock).mockResolvedValue(
    mine ? { success: true } : { success: false, error: "locked" },
  );
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (useRouter as jest.Mock).mockReturnValue({ replace: jest.fn() });
  (getCurrentAuthorizedUserId as jest.Mock).mockResolvedValue(42);
  (releaseLessonLock as jest.Mock).mockResolvedValue(undefined);
  (heartbeatLessonLock as jest.Mock).mockResolvedValue(true);
  (updateLesson as jest.Mock).mockResolvedValue({ ok: true, data: {} });
  lock(true);
});
afterEach(() => jest.useRealTimers());

const type = async () => {
  fireEvent.click(screen.getByText("type"));
  await flushDebounce();
};

describe("lesson renderer save state", () => {
  it("shows an error for a failed save, and Retry sends the latest content", async () => {
    await setup();
    (updateLesson as jest.Mock).mockResolvedValue({ ok: false, error: "x" });
    await type();
    expect(save?.summary.kind).toBe("error");
    expect(save?.canRetry).toBe(true);

    (updateLesson as jest.Mock).mockResolvedValue({ ok: true, data: {} });
    await act(async () => save?.retry());
    await settle();
    expect(updateLesson).toHaveBeenLastCalledWith(
      1,
      { blocksV2: [{ text: "typed1" }], blocksVersion: "v2" },
      { skipRevalidation: true },
    );
    expect(save?.summary.kind).toBe("saved");
  });

  it("clears the error when an edit made after the failure saves", async () => {
    await setup();
    (updateLesson as jest.Mock).mockResolvedValueOnce({ ok: false });
    await type();
    expect(save?.summary.kind).toBe("error");
    fireEvent.click(screen.getByText("type"));
    expect(save?.summary.kind).toBe("saving");
    await flushDebounce();
    expect(save?.summary.kind).toBe("saved");
  });

  it("shows an error when the Server Action rejects", async () => {
    await setup();
    (updateLesson as jest.Mock).mockRejectedValue(new Error("offline"));
    await type();
    expect(save?.summary.kind).toBe("error");
  });

  it("never shows an error for a save refused because of review", async () => {
    await setup();
    (updateLesson as jest.Mock).mockResolvedValue({
      error: REVIEW_FROZEN_ERROR,
    });
    await type();
    expect(save?.summary.kind).toBe("idle");
  });

  it("offers no Retry while read-only", async () => {
    lock(false);
    await setup();
    act(() => tracker.change("lesson-1-body"));
    await act(() => tracker.run("lesson-1-body", async () => "failed"));
    expect(save?.summary.kind).toBe("error");
    expect(save?.canRetry).toBe(false);
  });

  it("does not show Saving… when a Classic lesson mounts", async () => {
    await setup({
      blocksVersion: "v1",
      blocksV2: null,
      blocks: [{ id: "b", type: "text", content: "hi" }],
    });
    expect(save?.summary.kind).toBe("idle");
    await flushDebounce();
    expect(save?.summary.kind).toBe("idle");
  });
});
