import {
  emptyState,
  parseBackfillArgv,
  planGeneration,
  renderPicks,
  reviewIneligible,
  runDirName,
  runPool,
  selectTargets,
  summarize,
  type Choice,
  type RawDroplet,
  type RunState,
} from "../../../scripts/badges/backfill-lib";

const droplet = (o: Partial<RawDroplet> = {}): RawDroplet => ({
  id: 1,
  name: "D",
  status: "published",
  authorized_users: [{ id: 9 }],
  ...o,
});

describe("parseBackfillArgv", () => {
  it("reads generate flags, dedupes droplets and defaults concurrency", () => {
    expect(
      parseBackfillArgv([
        "generate",
        "--droplet",
        "3",
        "--droplet",
        "3",
        "--limit",
        "5",
        "--as-user",
        "7",
        "--regenerate",
        "--dry-run",
        "--yes",
        "--concurrency",
        "4",
      ]),
    ).toEqual({
      command: "generate",
      droplets: [3],
      limit: 5,
      asUser: 7,
      regenerate: true,
      dryRun: true,
      yes: true,
      concurrency: 4,
    });
    expect(parseBackfillArgv(["pick", "--yes"])).toMatchObject({
      command: "pick",
      yes: true,
      concurrency: 2,
    });
  });

  it.each([
    [[]],
    [["nope"]],
    [["generate", "--nope"]],
    [["pick", "--limit", "2"]],
    [["pick", "--droplet", "2"]],
    [["generate", "--droplet", "abc"]],
    [["generate", "--limit", "0"]],
    [["generate", "--concurrency", "5"]],
    [["generate", "--as-user"]],
  ])("rejects %j", (argv) => {
    expect(() => parseBackfillArgv(argv)).toThrow();
  });
});

describe("selectTargets", () => {
  it.each([
    ["not_published", droplet({ status: "draft" }), []],
    ["draft_copy", droplet({ originalDropletId: 5 }), []],
    ["hidden", droplet({ isHidden: true }), []],
    ["in_review", droplet({ inReview: true }), []],
    ["picked", droplet({ id: 2 }), [2]],
    ["no_author", droplet({ authorized_users: [] }), []],
  ])("skips %s", (reason, row, picked) => {
    const { targets, skipped } = selectTargets([row], {
      requestedIds: [],
      pickedIds: new Set(picked),
    });
    expect(targets).toEqual([]);
    expect(skipped).toEqual([{ id: row.id, reason }]);
  });

  it("reports a requested id that is missing", () => {
    expect(
      selectTargets([], { requestedIds: [4], pickedIds: new Set() }).skipped,
    ).toEqual([{ id: 4, reason: "not_found" }]);
  });

  it.each([
    [undefined, 9],
    [3, 3],
  ])("selects with asUser %s as user %s", (asUser, userId) => {
    const { targets } = selectTargets(
      [droplet({ isHidden: null, inReview: null })],
      { requestedIds: [], pickedIds: new Set(), asUser },
    );
    expect(targets.map((t) => t.userId)).toEqual([userId]);
  });
});

describe("planGeneration", () => {
  const state = (
    ids: number[],
    source: "generated" | "stored" = "generated",
  ): RunState => ({
    ...emptyState("http://x"),
    droplets: Object.fromEntries(
      ids.map((id) => [
        id,
        { status: "options" as const, source, updatedAt: "" },
      ]),
    ),
  });

  it.each([
    ["no stored options", 0, false, [], [], [1], []],
    ["stored, no regenerate", 2, false, [], [], [], [1]],
    ["regenerate, no state", 2, true, [], [], [1], []],
    ["regenerate, saved by this run", 2, true, [1], [], [], [1]],
    ["regenerate, saved but named", 2, true, [1], [1], [1], []],
  ])("%s", (_l, stored, regenerate, saved, explicit, generate, reuse) => {
    expect(
      planGeneration([1], new Map([[1, stored]]), state(saved), {
        regenerate,
        explicitIds: new Set(explicit),
      }),
    ).toEqual({ generate, reuse, deferred: [] });
  });

  it("redraws the author's options even if recorded in state", () => {
    expect(
      planGeneration([1], new Map([[1, 2]]), state([1], "stored"), {
        regenerate: true,
        explicitIds: new Set(),
      }).generate,
    ).toEqual([1]);
  });

  it("defers what is over the limit, in order", () => {
    expect(
      planGeneration([1, 2, 3], new Map(), emptyState("x"), {
        regenerate: false,
        explicitIds: new Set(),
        limit: 1,
      }),
    ).toEqual({ generate: [1], reuse: [], deferred: [2, 3] });
  });
});

describe("renderPicks", () => {
  const entry = (o = {}) => ({
    id: 1,
    name: "Name",
    optionCount: 3,
    changed: false,
    source: "generated" as const,
    ...o,
  });
  const choices = (c?: Choice) => new Map<number, Choice>(c ? [[1, c]] : []);

  it.each([
    ["defaults to 1", entry(), choices(), /^1 1 {2}# Name \(3 options\)$/m],
    ["keeps a choice", entry(), choices(2), /^1 2 /m],
    ["keeps skip", entry(), choices("skip"), /^1 skip /m],
    [
      "resets when changed",
      entry({ changed: true }),
      choices(2),
      /^1 1 .*regenerated/m,
    ],
    [
      "notes author options",
      entry({ source: "stored" }),
      choices(),
      /author's options/,
    ],
  ])("%s", (_l, e, previous, pattern) => {
    expect(renderPicks([e], previous)).toMatch(pattern);
  });
});

describe("reviewIneligible", () => {
  it("lists listed droplets that are no longer eligible, ignoring the author", () => {
    const rows = [
      droplet({ id: 1 }),
      droplet({ id: 2, isHidden: true }),
      droplet({ id: 3, authorized_users: [] }),
      droplet({ id: 4 }),
    ];
    expect(
      [...reviewIneligible(rows, [1, 2, 3, 4, 5], new Set([4]))].sort(),
    ).toEqual([
      [2, "hidden"],
      [4, "picked"],
      [5, "not_found"],
    ]);
  });
});

describe("summarize and runDirName", () => {
  it("lists counts and ids with reasons only", () => {
    const out = summarize("Generate", [
      { id: 1, outcome: "saved" },
      { id: 2, outcome: "failed", reason: "emblem_conflict" },
    ]);
    expect(out).toBe(
      "Generate: saved 1, failed 1\n  2 failed: emblem_conflict",
    );
  });

  it("names the run dir after the host", () => {
    expect(runDirName("http://localhost:1337")).toBe("backfill-localhost-1337");
  });
});

describe("runPool", () => {
  it("never runs more than n at once and finishes all", async () => {
    let inFlight = 0;
    let max = 0;
    let done = 0;
    await runPool([1, 2, 3, 4, 5, 6], 2, async () => {
      max = Math.max(max, ++inFlight);
      await new Promise((r) => setTimeout(r, 1));
      inFlight--;
      done++;
    });
    expect(max).toBe(2);
    expect(done).toBe(6);
  });
});
