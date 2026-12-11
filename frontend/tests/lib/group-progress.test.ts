import { DateTime } from "luxon";
import {
  averageProgress,
  cellState,
  filterMembers,
  focusColumn,
  formatDueDate,
  isDueSoon,
  matchesSearch,
  progressBuckets,
  relativeDays,
  sortMembers,
} from "@/lib/group-progress";

const NOW = DateTime.fromISO("2026-09-30T12:00:00");
const inDays = (days: number) => NOW.plus({ days });

describe("progressBuckets (ODY-1002)", () => {
  it("counts done, in progress and not started", () => {
    expect(progressBuckets([100, 100, 40, 0, 0, 0])).toEqual({
      done: 2,
      inProgress: 1,
      notStarted: 3,
    });
  });
});

describe("averageProgress", () => {
  it.each([
    [[100, 50, 0], 50],
    [[], 0],
  ])("%j -> %s", (percentages, expected) => {
    expect(averageProgress(percentages)).toBe(expected);
  });
});

describe("cellState and isDueSoon (Figma Progress cell)", () => {
  it.each([
    [100, true, "done"],
    [40, true, "progress"],
    [0, true, "notStarted"],
    [0, false, "idle"],
  ] as const)("%s%% with due soon %s -> %s", (pct, dueSoon, expected) => {
    expect(cellState(pct, dueSoon)).toBe(expected);
  });

  it.each([
    ["no date", null, false],
    ["in 3 days", inDays(3), true],
    ["in 10 days", inDays(10), false],
    ["past due", inDays(-2), true],
  ])("%s -> %s", (_label, due, expected) => {
    expect(isDueSoon(due, NOW)).toBe(expected);
  });
});

describe("focusColumn", () => {
  const column = (id: number, due: DateTime | null) => ({ id, due });

  it.each([
    ["the next one due", [column(1, inDays(9)), column(2, inDays(3))], 2],
    [
      "the last one due once all have passed",
      [column(1, inDays(-9)), column(2, inDays(-3))],
      2,
    ],
    ["nothing without due dates", [column(1, null)], undefined],
  ])("picks %s", (_label, columns, expected) => {
    expect(focusColumn(columns, NOW)?.id).toBe(expected);
  });
});

describe("due-date labels", () => {
  it("formats a date like Figma", () => {
    expect(formatDueDate(DateTime.fromISO("2026-10-03"))).toBe("Sat, Oct 3");
  });

  it.each([
    [0, "today"],
    [1, "tomorrow"],
    [3, "in 3 days"],
    [-1, "yesterday"],
    [-3, "3 days ago"],
  ])("%s days -> %s", (days, expected) => {
    expect(relativeDays(inDays(days), NOW)).toBe(expected);
  });
});

describe("sortMembers (ODY-1002)", () => {
  const ada = { id: 1, email: "ada@x.edu", lastName: "Ada" };
  const bo = { id: 2, email: "bo@x.edu", lastName: "Bo" };
  const cy = { id: 3, email: "cy@x.edu", lastName: null };
  const averages: Record<number, number> = { 1: 80, 2: 10, 3: 10 };

  it.each([
    ["name", [ada, bo, cy]],
    ["behind", [bo, cy, ada]], // lowest average first; the 10% tie goes by name
  ] as const)("sorts by %s", (sort, expected) => {
    expect(sortMembers([cy, ada, bo], sort, (m) => averages[m.id])).toEqual(
      expected,
    );
  });
});

describe("filterMembers", () => {
  // [member id, % on the item due next, overall %]
  const rows = [
    [1, 100, 90],
    [2, 50, 30],
    [3, 0, 0],
  ] as const;
  const focus = (m: (typeof rows)[number]) => m[1];
  const overall = (m: (typeof rows)[number]) => m[2];

  it.each([
    ["all", [1, 2, 3]],
    ["finished", [1]],
    ["notStarted", [3]],
    ["behind", [2, 3]], // below the 40% group average
  ] as const)("%s keeps %j", (filter, expected) => {
    expect(
      filterMembers([...rows], filter, focus, overall).map((m) => m[0]),
    ).toEqual(expected);
  });
});

describe("matchesSearch", () => {
  const ada = {
    id: 1,
    email: "ada@x.edu",
    firstName: "Ada",
    lastName: "Lovelace",
  };

  it.each([
    ["", true],
    ["LOVE", true],
    ["ada lovelace", true],
    ["x.edu", true],
    ["grace", false],
  ])("%j -> %s", (query, expected) => {
    expect(matchesSearch(ada, query)).toBe(expected);
  });
});
