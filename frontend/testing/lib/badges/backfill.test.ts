import {
  emptyState,
  isOldStyle,
  lacksPromptVersion,
  parseBackfillArgv,
  optionsChanged,
  parsePicks,
  planGeneration,
  renderPicks,
  resolvePicks,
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
    [undefined, 9, [{ id: 9 }]],
    [3, 9, [{ id: 9 }]],
    [3, 3, []],
  ])(
    "with asUser %s and authors %j picks user %s",
    (asUser, userId, authors) => {
      const { targets } = selectTargets(
        [
          droplet({
            isHidden: null,
            inReview: null,
            authorized_users: authors,
          }),
        ],
        { requestedIds: [], pickedIds: new Set(), asUser },
      );
      expect(targets.map((t) => t.userId)).toEqual([userId]);
    },
  );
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

  it.each([
    ["old style, no regenerate", [1], 5, [1], []],
    ["old style, over the limit", [1, 2], 1, [1], [2]],
    ["current style, no regenerate", [], 5, [], []],
  ])("%s", (_l, old, limit, generate, deferred) => {
    const ids = old.length > 1 ? old : [1];
    const plan = planGeneration(
      ids,
      new Map(ids.map((id) => [id, 2])),
      emptyState("x"),
      {
        regenerate: false,
        explicitIds: new Set(),
        limit,
        oldStyle: new Set(old),
      },
    );
    expect(plan.generate).toEqual(generate);
    expect(plan.deferred).toEqual(deferred);
    expect(plan.reuse).toEqual(old.length ? [] : [1]);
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

describe("parsePicks", () => {
  it("reads choices, skips comments and blank lines", () => {
    const { picks, errors } = parsePicks(
      "# header\n\n1 2  # Name (3 options)\n  7 skip\n",
    );
    expect(errors).toEqual([]);
    expect([...picks]).toEqual([
      [1, 2],
      [7, "skip"],
    ]);
  });

  it.each([
    ["bad syntax", "1 two", "line 1: bad syntax"],
    ["missing choice", "\n5", "line 2: bad syntax"],
    ["duplicate id", "1 1\n1 2", "line 2: duplicate id"],
  ])("reports %s with the line number only", (_l, text, message) => {
    expect(parsePicks(text).errors).toEqual([message]);
  });

  it("records each droplet's line", () => {
    expect([...parsePicks("# h\n4 1\n\n6 skip").lines]).toEqual([
      [4, 2],
      [6, 4],
    ]);
  });

  it("round-trips renderPicks defaults", () => {
    const entries = [1, 2].map((id) => ({
      id,
      name: `N${id}`,
      optionCount: 3,
      changed: false,
      source: "generated" as const,
    }));
    const { picks, errors } = parsePicks(renderPicks(entries, new Map()));
    expect(errors).toEqual([]);
    expect([...picks]).toEqual([
      [1, 1],
      [2, 1],
    ]);
  });
});

describe("resolvePicks", () => {
  const state = (): RunState => ({
    ...emptyState("http://x"),
    droplets: {
      "1": {
        status: "options",
        userId: 9,
        reviewOptionIds: [10, 11, 12],
        updatedAt: "",
      },
      "2": { status: "options", reviewOptionIds: [20], updatedAt: "" },
      "3": { status: "picked", updatedAt: "" },
      "4": { status: "options", userId: 9, updatedAt: "" },
    },
  });
  const fresh = new Map([
    [1, [10, 11, 12]],
    [2, [20]],
  ]);
  const run = (
    picks: [number, Choice][],
    over: {
      fresh?: Map<number, number[]>;
      picked?: number[];
      bad?: [number, "hidden"][];
      user?: number;
    } = {},
  ) =>
    resolvePicks(
      new Map(picks),
      new Map(picks.map(([id], i) => [id, i + 1])),
      state(),
      over.fresh ?? fresh,
      new Set(over.picked),
      new Map(over.bad),
      over.user,
    );

  it("maps choice 2 to the second reviewed option", () => {
    expect(
      run(
        [
          [1, 2],
          [2, "skip"],
        ],
        { user: undefined },
      ).toPick,
    ).toEqual([{ dropletId: 1, optionId: 11, userId: 9 }]);
  });

  it("uses --as-user only when no user was recorded", () => {
    expect(run([[2, 1]], { user: 5 }).toPick).toEqual([
      { dropletId: 2, optionId: 20, userId: 5 },
    ]);
    expect(run([[1, 1]], { user: 5 }).toPick[0].userId).toBe(9);
  });

  it.each([
    ["unknown droplet", [[5, 1]], "line 1: droplet 5: not waiting"],
    ["no reviewed options", [[4, 1]], "line 1: droplet 4: not waiting"],
    [
      "option too high",
      [
        [3, "skip"],
        [1, 4],
      ],
      "line 2: droplet 1: option 4 is not 1 to 3",
    ],
    ["option zero", [[1, 0]], "option 0"],
    ["no user", [[2, 1]], "line 1: droplet 2: no user recorded"],
  ] as [string, [number, Choice][], string][])(
    "errors on %s",
    (_l, picks, msg) => {
      expect(run(picks).errors.join()).toContain(msg);
    },
  );

  it.each([
    ["skip", [[1, "skip"]], {}, "skipped_by_admin"],
    ["already picked in Strapi", [[1, 1]], { picked: [1] }, "already_picked"],
    ["picked in an earlier run", [[3, 1]], {}, "already_picked"],
    [
      "options changed",
      [[1, 1]],
      { fresh: new Map([[1, [10, 11, 13]]]) },
      "options_changed",
    ],
    ["no fresh options", [[1, 1]], { fresh: new Map() }, "options_changed"],
    ["now ineligible", [[1, 1]], { bad: [[1, "hidden"]] }, "hidden"],
  ] as [string, [number, Choice][], Parameters<typeof run>[1], string][])(
    "skips %s",
    (_l, picks, over, reason) => {
      const out = run(picks, over);
      expect(out.errors).toEqual([]);
      expect(out.toPick).toEqual([]);
      expect(out.skipped).toContainEqual({ id: picks[0][0], reason });
    },
  );

  it("skips a state droplet missing from the file as not_listed", () => {
    expect(run([[1, 1]]).skipped).toContainEqual({
      id: 2,
      reason: "not_listed",
    });
  });
});

describe("optionsChanged", () => {
  it.each([
    ["never reviewed", undefined, [1, 2], false],
    ["same ids", [1, 2], [1, 2], false],
    ["regenerated by the script or the author", [1, 2], [3, 4], true],
    ["fewer options", [1, 2, 3], [1, 2], true],
  ])("%s", (_l, reviewed, now, expected) => {
    expect(optionsChanged(reviewed, now)).toBe(expected);
  });

  it("makes renderPicks reset an earlier choice to 1", () => {
    const entry = {
      id: 1,
      name: "N",
      optionCount: 3,
      changed: optionsChanged([1, 2, 3], [4, 5, 6]),
      source: "generated" as const,
    };
    expect(renderPicks([entry], new Map([[1, 3]]))).toMatch(
      /^1 1 .*regenerated/m,
    );
  });
});

describe("isOldStyle", () => {
  it.each([
    [null, true],
    [undefined, false],
    ["v1", true],
    ["badge-2026-12-03", true],
    ["badge-2026-12-02.9", true],
    ["badge-2025-12-04.1", true],
    ["badge-2026-12-03.0", true],
    ["badge-2026-12-03.1", false],
    ["badge-2026-12-03.5", false],
    ["badge-2026-12-03.10", false],
    ["badge-2026-12-08.1", false],
    ["badge-2027-01-01.1", false],
  ])("%j -> %s", (version, expected) => {
    expect(isOldStyle(version)).toBe(expected);
  });
});

describe("renderPicks notes for old styles", () => {
  const base = {
    id: 1,
    name: "N",
    optionCount: 3,
    changed: true,
    source: "stored" as const,
  };
  it("notes a redraw and a kept old-style set", () => {
    expect(renderPicks([{ ...base, redrawn: true }], new Map())).toContain(
      "redrawn: old style",
    );
    expect(renderPicks([{ ...base, oldStyle: true }], new Map())).toContain(
      "old style",
    );
  });
});

describe("lacksPromptVersion", () => {
  it.each([
    ["key absent", [{ id: 1 }], true],
    ["key null", [{ id: 1, promptVersion: null }], false],
    ["key set", [{ id: 1, promptVersion: "v1" }], false],
    ["one of two absent", [{ promptVersion: "v1" }, { id: 2 }], true],
    ["no options", [], false],
  ])("%s", (_l, options, expected) => {
    expect(lacksPromptVersion(options)).toBe(expected);
  });
});
