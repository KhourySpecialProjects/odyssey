import { coverArtGeometry, type CoverProgress } from "@/lib/cover-art";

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
});
