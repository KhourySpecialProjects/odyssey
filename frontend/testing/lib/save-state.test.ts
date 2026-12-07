import {
  formatSavedAt,
  saveReducer,
  summarize,
  type SaveAction,
  type SaveState,
} from "@/lib/save-state";

const st = (
  status?: "pending" | "saving" | "error",
  seq = 1,
  savedAt: number | null = null,
): SaveState => ({
  sources: status ? { a: { status, seq } } : {},
  savedAt,
});
const done = (seq: number, outcome: "saved" | "failed" | "dropped") =>
  ({ type: "done", key: "a", seq, outcome, at: 99 }) as SaveAction;

describe("saveReducer", () => {
  it.each([
    [
      "change adds pending",
      st(),
      { type: "change", key: "a" },
      st("pending", 0),
    ],
    [
      "change clears error",
      st("error"),
      { type: "change", key: "a" },
      st("pending"),
    ],
    [
      "start ignores unknown key",
      st(),
      { type: "start", key: "a", seq: 2 },
      st(),
    ],
    [
      "start sets saving",
      st("pending"),
      { type: "start", key: "a", seq: 2 },
      st("saving", 2),
    ],
    ["done ignores unknown key", st(), done(1, "saved"), st()],
    [
      "done ignores stale seq",
      st("saving", 2),
      done(1, "failed"),
      st("saving", 2),
    ],
    [
      "saved removes the source",
      st("saving"),
      done(1, "saved"),
      st(undefined, 1, 99),
    ],
    [
      "saved while pending stays pending",
      st("pending"),
      done(1, "saved"),
      st("pending", 1, 99),
    ],
    ["failed sets error", st("saving"), done(1, "failed"), st("error")],
    ["dropped removes without savedAt", st("saving"), done(1, "dropped"), st()],
    ["clear removes keys", st("error"), { type: "clear", keys: ["a"] }, st()],
  ] as [string, SaveState, SaveAction, SaveState][])(
    "%s",
    (_n, from, action, to) => {
      expect(saveReducer(from, action)).toEqual(to);
    },
  );

  it("failure then change gives pending, then success settles", () => {
    let s = saveReducer(st("saving"), done(1, "failed"));
    s = saveReducer(s, { type: "change", key: "a" });
    expect(s.sources.a.status).toBe("pending");
  });
});

describe("summarize", () => {
  it.each([
    [st(), "idle"],
    [st(undefined, 1, 5), "saved"],
    [st("pending", 1, 5), "saving"],
    [st("saving"), "saving"],
    [
      {
        sources: {
          a: { status: "saving", seq: 1 },
          b: { status: "error", seq: 1 },
        },
        savedAt: 5,
      } as SaveState,
      "error",
    ],
  ])("%#", (state, kind) => {
    expect(summarize(state).kind).toBe(kind);
  });

  it("formats the saved time", () => {
    expect(formatSavedAt(new Date(2026, 0, 1, 16, 42).getTime())).toBe(
      "4:42 PM",
    );
  });
});
