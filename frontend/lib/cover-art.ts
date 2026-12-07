/**
 * Deterministic geometry for the droplet card's cover art (ODY-1040): a small
 * sea chart with one island, seeded from the droplet's slug. Pure: the same
 * input always gives the same drawing. Order of `rand()` calls is part of the
 * design; do not reorder.
 */

export const BANNER_W = 320;
export const BANNER_H = 112;
const SQUASH = 0.74;
const BADGE_R = 13;
const BOAT_SIZE = 18;
const GLYPH_SIZE = 15;

export interface CoverProgress {
  enrolled: boolean;
  complete: boolean;
  /** 0..1 */
  pct: number;
}

export interface CoverArtGeometry {
  viewBox: string;
  width: number;
  height: number;
  waves: string[];
  /** Island rings, outermost first. */
  shallow: string;
  sand: string;
  land: string;
  contour: string;
  badge: { cx: number; cy: number; r: number };
  route: string;
  boat: { x: number; y: number; size: number } | null;
  flag: { pole: string; flag: string } | null;
  /** True when the sea chart is mirrored. The glyph never is. */
  flip: boolean;
  glyph: { cx: number; cy: number; size: number };
}

export const seeded = (seed: number) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export const hashStr = (str: string) => {
  let h = 2166136261;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export interface IslandVertex {
  a: number;
  k: number;
}

export const islandShape = (rand: () => number, n = 7): IslandVertex[] =>
  Array.from({ length: n }, (_, i) => ({
    a: (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.5,
    k: 0.84 + rand() * 0.3,
  }));

const f = (v: number) => v.toFixed(1);

/** Closed Catmull-Rom curve (as cubic Beziers) through the island's vertices. */
export function blob(
  cx: number,
  cy: number,
  r: number,
  shape: IslandVertex[],
  squash: number,
): string {
  const p = shape.map(({ a, k }) => [
    cx + Math.cos(a) * r * k,
    cy + Math.sin(a) * r * k * squash,
  ]);
  const n = p.length;
  let path = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n];
    const p1 = p[i];
    const p2 = p[(i + 1) % n];
    const p3 = p[(i + 2) % n];
    path += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${path}Z`;
}

const bez = (
  p0: number[],
  p1: number[],
  p2: number[],
  p3: number[],
  t: number,
) => {
  const u = 1 - t;
  return [0, 1].map(
    (k) =>
      u * u * u * p0[k] +
      3 * u * u * t * p1[k] +
      3 * u * t * t * p2[k] +
      t * t * t * p3[k],
  );
};

const waveMark = (x: number, y: number, w: number) =>
  `M${f(x)} ${f(y)}q${w / 4} ${-w / 5} ${w / 2} 0t${w / 2} 0`;

export function coverArtGeometry({
  slug,
  progress,
}: {
  slug: string;
  kind?: "banner";
  progress: CoverProgress;
}): CoverArtGeometry {
  const rand = seeded(hashStr(slug) || 7);
  const shape = islandShape(rand);
  const [W, H] = [BANNER_W, BANNER_H];
  const cx = W * (0.6 + rand() * 0.2);
  const cy = H / 2 + (rand() - 0.5) * 12;
  const r = 25 + rand() * 7;

  const waves: string[] = [];
  for (let i = 0; i < 60 && waves.length < 7; i++) {
    const x = 6 + rand() * (W - 22);
    const y = 8 + rand() * (H - 16);
    if (Math.hypot(x + 6 - cx, (y - cy) / SQUASH) < r * 1.9) continue;
    waves.push(waveMark(x, y, 12));
  }

  const p0 = [-6, H * (0.66 + rand() * 0.18)];
  const p1 = [W * 0.2, H * (0.18 + rand() * 0.22)];
  const p2 = [cx - r * 2.5, cy + r * 1.1];
  const p3 = [cx - r * 1.5, cy + r * 0.2];
  const route = `M${p0.join(" ")}C${p1.join(" ")} ${p2.join(" ")} ${p3.join(" ")}`;

  let boat: CoverArtGeometry["boat"] = null;
  if (progress.enrolled && !progress.complete) {
    const pct = Math.min(1, Math.max(0, progress.pct));
    const [bx, by] = bez(p0, p1, p2, p3, 0.14 + 0.72 * pct);
    boat = {
      x: bx - BOAT_SIZE / 2,
      y: by - BOAT_SIZE * 0.88,
      size: BOAT_SIZE,
    };
  }

  let flag: CoverArtGeometry["flag"] = null;
  if (progress.complete) {
    const fx = cx + r * 0.64;
    const fy = cy - r * 0.02;
    const h = 19;
    flag = {
      pole: `M${f(fx)} ${f(fy)}v${-h}`,
      flag: `M${f(fx)} ${f(fy - h)}l${f(h * 0.66)} ${f(h * 0.22)}l${f(-h * 0.66)} ${f(h * 0.22)}Z`,
    };
  }

  const flip = rand() < 0.4;

  return {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    waves,
    shallow: blob(cx, cy, r * 1.62, shape, SQUASH),
    sand: blob(cx, cy, r * 1.16, shape, SQUASH),
    land: blob(cx, cy, r, shape, SQUASH),
    contour: blob(cx + r * 0.05, cy - r * 0.04, r * 0.72, shape, SQUASH),
    badge: { cx, cy, r: BADGE_R },
    route,
    boat,
    flag,
    flip,
    glyph: { cx: flip ? W - cx : cx, cy, size: GLYPH_SIZE },
  };
}
