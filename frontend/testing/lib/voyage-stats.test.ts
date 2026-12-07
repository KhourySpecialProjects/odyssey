import {
  formatIslandsDone,
  formatVoyageSummary,
  voyageStats,
} from "@/lib/voyage-stats";
import { branchNode, mainNode } from "../mocks/voyage-nodes";

// Two islands: 1 (+ branches 11, 12 optional) and 2 (+ branch 21).
const nodes = () => [
  mainNode({ id: 1 }),
  branchNode(1, { id: 11 }),
  branchNode(1, { id: 12, branchType: "optional" }),
  mainNode({ id: 2 }),
  branchNode(2, { id: 21 }),
];
const voyage = (n = nodes()) => ({ slug: "web", voyage_nodes: n });
const stats = (done: number[] = [], n = nodes()) =>
  voyageStats(voyage(n), new Set(done));
const statuses = (done: number[]) => stats(done).islands.map((i) => i.status);

describe("wording", () => {
  it.each([
    [
      { islands: 5, branches: 11, droplets: 23 },
      "5 islands · 11 branches · 23 droplets",
    ],
    [
      { islands: 1, branches: 1, droplets: 1 },
      "1 island · 1 branch · 1 droplet",
    ],
    [
      { islands: 0, branches: 0, droplets: 0 },
      "0 islands · 0 branches · 0 droplets",
    ],
  ])("summary %j", (counts, text) => {
    expect(formatVoyageSummary(counts)).toBe(text);
  });

  it.each([
    [{ islands: 5, islandsDone: 1 }, "1 of 5 islands done"],
    [{ islands: 1, islandsDone: 0 }, "0 of 1 island done"],
  ])("islands done %j", (counts, text) => {
    expect(formatIslandsDone(counts)).toBe(text);
  });
});

describe("voyageStats counts", () => {
  it("counts islands, branches and droplets (playlist droplets + linked droplet nodes)", () => {
    const { counts, labels } = stats();
    expect(counts).toEqual({
      islands: 2,
      branches: 3,
      droplets: 7,
      islandsDone: 0,
    });
    expect(labels.summary).toBe("2 islands · 3 branches · 7 droplets");
    expect(labels.islandsDone).toBe("0 of 2 islands done");
  });

  it("does not count a droplet node with no droplet linked", () => {
    const n = [
      mainNode({ id: 1 }),
      branchNode(1, { id: 2, droplet: undefined }),
    ];
    expect(stats([], n).counts.droplets).toBe(2);
  });

  it("handles an empty voyage", () => {
    const s = voyageStats({ slug: "x" }, new Set());
    expect(s.islands).toEqual([]);
    expect(s.currentIslandId).toBeNull();
    expect(s.continueTarget).toBeNull();
    expect(s.labels.continueLabel).toBeNull();
  });
});

describe("island status", () => {
  it.each([
    ["nothing done", [], ["not-started", "not-started"]],
    ["only an optional branch done", [12], ["in-progress", "not-started"]],
    [
      "island done but a required branch is not",
      [1],
      ["in-progress", "not-started"],
    ],
    ["all required done (optional skipped)", [1, 11], ["done", "not-started"]],
    ["everything done", [1, 11, 2, 21], ["done", "done"]],
  ])("%s", (_name, done, expected) => {
    expect(statuses(done)).toEqual(expected);
  });

  it("ignores an unpublished droplet when deciding done", () => {
    const n = [
      mainNode({ id: 1 }),
      branchNode(1, {
        id: 2,
        droplet: { slug: "d", status: "draft" } as never,
      }),
    ];
    expect(stats([1], n).islands[0].status).toBe("done");
  });

  it("counts islandsDone", () => {
    expect(stats([1, 11]).counts.islandsDone).toBe(1);
  });
});

describe("current island and Continue", () => {
  it.each([
    ["first island when nothing is done", [], 1],
    ["the first island with progress", [21], 2],
    ["first in-progress over an earlier untouched one", [2], 2],
    ["the next not-started island when earlier ones are done", [1, 11], 2],
    ["the last island when all are done", [1, 11, 2, 21], 2],
  ])("%s", (_name, done, expectedId) => {
    const s = stats(done);
    expect(s.currentIslandId).toBe(expectedId);
    expect(s.islands.filter((i) => i.isCurrent).map((i) => i.nodeId)).toEqual([
      expectedId,
    ]);
  });

  it("continues at the island first, then required branches, then optional", () => {
    expect(stats([]).continueTarget?.nodeId).toBe(1);
    expect(stats([1]).continueTarget?.nodeId).toBe(11);
    expect(stats([1, 11]).continueTarget?.nodeId).toBe(2); // island 1 is done, so island 2
  });

  it("offers an optional branch when it is the only thing left", () => {
    const n = [
      mainNode({ id: 1 }),
      branchNode(1, { id: 2, branchType: "optional" }),
    ];
    expect(stats([1], n).islands[0].status).toBe("done");
    expect(stats([1], n).continueTarget?.nodeId).toBe(2);
  });

  it("is null with nothing left", () => {
    expect(stats([1, 11, 2, 21]).continueTarget).toBeNull();
  });

  it("names a droplet by its name and links to it", () => {
    const t = stats([1]).continueTarget;
    expect(t).toMatchObject({
      kind: "droplet",
      title: "Droplet 11",
      href: "/d/drop-11",
    });
    expect(stats([1]).labels.continueLabel).toBe("Continue: Droplet 11");
  });

  it("names a playlist island by the playlist name", () => {
    expect(stats().continueTarget).toMatchObject({
      kind: "playlist",
      title: "Playlist 1",
      href: "/p/island-1",
    });
  });
});
