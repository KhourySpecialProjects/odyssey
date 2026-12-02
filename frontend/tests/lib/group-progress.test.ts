import {
  averageProgress,
  progressBuckets,
  sortMembers,
} from "@/lib/group-progress";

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
