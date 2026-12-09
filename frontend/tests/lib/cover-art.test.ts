import {
  chainGeometry,
  coverArtGeometry,
  type CoverProgress,
} from "@/lib/cover-art";

const idle: CoverProgress = { enrolled: false, complete: false, pct: 0 };
const sailing = (pct: number): CoverProgress => ({
  enrolled: true,
  complete: false,
  pct,
});
const done: CoverProgress = { enrolled: true, complete: true, pct: 1 };
const art = (slug: string, progress = idle) =>
  coverArtGeometry({ slug, kind: "banner", progress });

describe("coverArtGeometry", () => {
  it("is deterministic per slug", () => {
    expect(art("python-basics")).toEqual(art("python-basics"));
  });

  it("differs between slugs", () => {
    expect(art("python-basics").land).not.toEqual(art("git-basics").land);
  });

  it("has no boat unless enrolled and unfinished", () => {
    expect(art("a", idle).boat).toBeNull();
    expect(art("a", done).boat).toBeNull();
    expect(art("a", sailing(0.5)).boat).not.toBeNull();
  });

  it("moves the boat along the route as progress grows", () => {
    const xs = [0, 0.3, 0.6, 1].map((p) => art("a", sailing(p)).boat!.x);
    for (let i = 1; i < xs.length; i++)
      expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });

  it("flies a flag only when complete", () => {
    expect(art("a", done).flag).not.toBeNull();
    expect(art("a", idle).flag).toBeNull();
    expect(art("a", sailing(0.5)).flag).toBeNull();
  });

  it("mirrors about 40% of covers and never moves the glyph by transform", () => {
    const slugs = Array.from({ length: 200 }, (_, i) => `droplet-${i}`);
    const flipped = slugs.filter((s) => art(s).flip).length / slugs.length;
    expect(flipped).toBeGreaterThan(0.3);
    expect(flipped).toBeLessThan(0.5);
    const g = art(slugs.find((s) => art(s).flip)!);
    expect(g.glyph.cx).toBeCloseTo(g.width - g.badge.cx);
  });

  it("keeps every coordinate finite and near the chart", () => {
    for (let i = 0; i < 100; i++) {
      const g = art(`s-${i}`, sailing(i / 100));
      const nums = [g.land, g.shallow, g.sand, g.contour, g.route, ...g.waves]
        .join(" ")
        .match(/-?\d+(\.\d+)?/g)!
        .map(Number);
      expect(nums.every(Number.isFinite)).toBe(true);
      expect(g.badge.cx).toBeGreaterThan(0);
      expect(g.badge.cx).toBeLessThan(g.width);
      expect(g.badge.cy).toBeGreaterThan(0);
      expect(g.badge.cy).toBeLessThan(g.height);
      expect(Number.isFinite(g.boat!.x) && Number.isFinite(g.boat!.y)).toBe(
        true,
      );
    }
  });

  it("splits the route into a sailed part and the rest at the boat", () => {
    const part = art("a", sailing(0.5));
    expect(part.routeDone).toMatch(/^M/);
    expect(part.routeRest).toMatch(/^M/);
    expect(art("a", idle).routeDone).toBeNull();
    expect(art("a", idle).routeRest).toBe(art("a", idle).route);
    expect(art("a", done).routeRest).toBeNull();
    expect(art("a", done).routeDone).toBe(art("a", done).route);
  });

  it("points the boat along the route and sits it on the route end of the sailed part", () => {
    const b = art("a", sailing(0.5)).boat!;
    expect(b.dir).toBe(1);
    // Example 1's banner boat: an 18-unit sail mark, no wake.
    expect(b).toEqual({ x: b.x, y: b.y, size: 18, dir: 1 });
    const end = art("a", sailing(0.5)).routeDone!.match(
      /-?\d+\.\d+ -?\d+\.\d+$/,
    )![0];
    expect(end).toBe(`${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  });

  it("keeps the island shape, adds depth rings, rocks, trees, an islet and a landing dot", () => {
    const g = art("python-basics");
    expect(g.island.depth).toHaveLength(2);
    expect(g.island.rocks).toHaveLength(3);
    expect(g.island.trees.length).toBeGreaterThan(0);
    expect(g.island.trees.length).toBeLessThanOrEqual(7);
    expect(g.islet.trees.length).toBeLessThanOrEqual(2);
    expect(g.landing.r).toBe(2);
  });

  it("keeps trees clear of the badge", () => {
    for (let i = 0; i < 50; i++) {
      const { island } = art(`s-${i}`);
      for (const t of island.trees)
        expect(
          Math.hypot(t.x - island.badge.cx, (t.y - island.badge.cy) / 0.74),
        ).toBeGreaterThanOrEqual(island.badge.r + 3);
    }
  });

  it("puts the compass at the bottom, never in the top-right quarter", () => {
    for (let i = 0; i < 100; i++) {
      const g = art(`s-${i}`);
      expect(g.compass.y).toBeGreaterThan(g.height / 2);
      expect(g.compass.x).toBe(g.flip ? g.width - 16 : 16);
    }
  });
});

describe("chainGeometry", () => {
  const chain = (done: boolean[], extra = {}) =>
    chainGeometry({ slug: "intro", done, ...extra });

  it("is deterministic and draws at most five islands, with a +N chip for the rest", () => {
    expect(chain([false, false])).toEqual(chain([false, false]));
    const g = chain(Array(8).fill(false).slice(0, 5), { more: 3 });
    expect(g.islands).toHaveLength(5);
    expect(g.more?.label).toBe("+3");
    expect(chain([false]).more).toBeNull();
  });

  it("joins islands with segments, solid when the next island is done", () => {
    const g = chain([true, true, false]);
    expect(g.segments.map((s) => s.done)).toEqual([true, false]);
  });

  it("rings the first open island and sails a boat to it only once started", () => {
    const fresh = chain([false, false, false]);
    expect(fresh.islands.some((i) => i.current)).toBe(false);
    expect(fresh.boat).toBeNull();
    const going = chain([true, false, false]);
    expect(going.islands.map((i) => i.current)).toEqual([false, true, false]);
    expect(going.islands.map((i) => i.flag !== null)).toEqual([
      true,
      false,
      false,
    ]);
    expect(going.boat?.size).toBe(18);
    // Started but nothing finished yet: ring on the first island, no boat.
    const begun = chain([false, false], { started: true });
    expect(begun.islands[0].current).toBe(true);
    expect(begun.boat).toBeNull();
    expect(chain([true, true]).boat).toBeNull();
  });

  it("keeps islands out of the top-right corner", () => {
    for (let n = 1; n <= 5; n++)
      for (let i = 0; i < 30; i++) {
        const g = chainGeometry({ slug: `c-${i}`, done: Array(n).fill(false) });
        for (const isl of g.islands)
          expect(isl.cx + isl.r > 320 - 56 && isl.cy - isl.r < 44).toBe(false);
      }
  });
});
