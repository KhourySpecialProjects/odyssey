/**
 * Deterministic geometry for the Explore cards' cover art (ODY-1040): a small
 * top-down sea chart, seeded from the droplet's slug (one island) or from a
 * playlist's or voyage's slug (a chain of islands). Pure: the same
 * input always gives the same drawing. Order of `rand()` calls is part of the
 * design; do not reorder.
 */

export const BANNER_W = 320;
export const BANNER_H = 112;
const SQUASH = 0.74;
const BADGE_R = 13;
const BOAT_S = 14;
const GLYPH_SIZE = 15;
/** Islands on a playlist or voyage chain, at most. */
export const CHAIN_MAX = 5;

export interface CoverProgress {
  enrolled: boolean;
  complete: boolean;
  /** 0..1 */
  pct: number;
}

export interface Dot {
  x: number;
  y: number;
  r: number;
}

/** One island of the chart: the rings, rocks and trees around a badge. */
export interface IslandGeometry {
  /** Dashed depth rings, innermost first. */
  depth: [string, string];
  shallow: string;
  sand: string;
  land: string;
  contour: string;
  rocks: Dot[];
  trees: Dot[];
  badge: { cx: number; cy: number; r: number };
}

export interface Boat {
  /** On the route. The mark sits above this point. */
  x: number;
  y: number;
  /** Width and height of the sail mark. */
  size: number;
  /** 1 when travelling right, -1 when travelling left (the mark is mirrored). */
  dir: 1 | -1;
  wake: string;
}

export interface Compass {
  x: number;
  y: number;
  s: number;
}

export interface CoverArtGeometry {
  viewBox: string;
  width: number;
  height: number;
  grid: string;
  waves: string[];
  island: IslandGeometry;
  /** Island rings, outermost first. */
  shallow: string;
  sand: string;
  land: string;
  contour: string;
  islet: { shallow: string; sand: string; land: string; trees: Dot[] };
  badge: { cx: number; cy: number; r: number };
  /** The whole route. */
  route: string;
  /** The sailed part (solid) and the rest (dotted); null when empty. */
  routeDone: string | null;
  routeRest: string | null;
  landing: Dot;
  compass: Compass;
  boat: Boat | null;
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

/** Radius factor of the island's outline at angle `a` (interpolated between vertices). */
function radiusAt(shape: IslandVertex[], a: number): number {
  const sorted = [...shape].sort((x, y) => x.a - y.a);
  const TAU = Math.PI * 2;
  const A = ((a % TAU) + TAU) % TAU;
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const q = sorted[(i + 1) % sorted.length];
    const qa = q.a <= p.a ? q.a + TAU : q.a;
    const AA = A < p.a ? A + TAU : A;
    if (AA >= p.a && AA <= qa)
      return p.k + (q.k - p.k) * ((AA - p.a) / (qa - p.a));
  }
  return 1;
}

const bezTan = (
  p0: number[],
  p1: number[],
  p2: number[],
  p3: number[],
  t: number,
) => {
  const u = 1 - t;
  return [0, 1].map(
    (k) =>
      3 * u * u * (p1[k] - p0[k]) +
      6 * u * t * (p2[k] - p1[k]) +
      3 * t * t * (p3[k] - p2[k]),
  );
};

const lerp = (a: number[], b: number[], t: number) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** De Casteljau split of a cubic at `t`. */
function splitBez(
  p0: number[],
  p1: number[],
  p2: number[],
  p3: number[],
  t: number,
): [number[][], number[][]] {
  const a = lerp(p0, p1, t);
  const b = lerp(p1, p2, t);
  const c = lerp(p2, p3, t);
  const d = lerp(a, b, t);
  const e = lerp(b, c, t);
  const m = lerp(d, e, t);
  return [
    [p0, a, d, m],
    [m, e, c, p3],
  ];
}

const cubic = ([p0, p1, p2, p3]: number[][]) =>
  `M${f(p0[0])} ${f(p0[1])}C${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])} ${f(p3[0])} ${f(p3[1])}`;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Two short strokes behind the boat. */
function wakePath(dir: number, w: number): string {
  const g = (n: number) => n.toFixed(2);
  return `M${g(-dir * w * 0.5)} 1q${g(-dir * w * 0.35)} -1.2 ${g(-dir * w * 0.75)} 0M${g(-dir * w * 0.42)} 3q${g(-dir * w * 0.3)} -0.8 ${g(-dir * w * 0.6)} 0`;
}

/** A boat on the point (x, y) travelling along tangent `ang`. */
const boatAt = (x: number, y: number, s: number, ang: number[]): Boat => {
  const dir = ang[0] < 0 ? -1 : 1;
  const size = s * 1.9;
  return { x, y, size, dir, wake: wakePath(dir, size) };
};

function scatterTrees(
  cx: number,
  cy: number,
  r: number,
  shape: IslandVertex[],
  rand: () => number,
  n: number,
  avoidR: number,
): Dot[] {
  const out: Dot[] = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const k = radiusAt(shape, a);
    const rr = r * k * (0.74 + rand() * 0.16);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * SQUASH;
    if (Math.hypot(x - cx, (y - cy) / SQUASH) < avoidR) continue;
    const t = 2.1 + rand() * 1.3;
    out.push({ x, y, r: t });
  }
  return out;
}

function scatterRocks(
  cx: number,
  cy: number,
  r: number,
  shape: IslandVertex[],
  rand: () => number,
  n: number,
): Dot[] {
  const out: Dot[] = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const rr = r * radiusAt(shape, a) * (1.3 + rand() * 0.18);
    out.push({
      x: cx + Math.cos(a) * rr,
      y: cy + Math.sin(a) * rr * SQUASH,
      r: 0.9 + rand() * 0.9,
    });
  }
  return out;
}

/** The island at (cx, cy): rings, rocks, trees. Draws from `rand` for rocks, then trees. */
function islandGeometry(
  cx: number,
  cy: number,
  r: number,
  shape: IslandVertex[],
  rand: () => number,
  { badgeR, treesN }: { badgeR: number; treesN: number },
): IslandGeometry {
  const rocks = scatterRocks(cx, cy, r, shape, rand, 3);
  const trees = scatterTrees(cx, cy, r, shape, rand, treesN, badgeR + 3);
  return {
    depth: [
      blob(cx, cy, r * 2.05, shape, SQUASH),
      blob(cx, cy, r * 2.45, shape, SQUASH),
    ],
    shallow: blob(cx, cy, r * 1.62, shape, SQUASH),
    sand: blob(cx, cy, r * 1.16, shape, SQUASH),
    land: blob(cx, cy, r, shape, SQUASH),
    contour: blob(cx + r * 0.05, cy - r * 0.04, r * 0.72, shape, SQUASH),
    rocks,
    trees,
    badge: { cx, cy, r: badgeR },
  };
}

/** Pole and pennant of a flag planted at (x, y), `h` tall. */
export const flagPaths = (x: number, y: number, h: number) => ({
  pole: `M${f(x)} ${f(y)}v${-h}`,
  flag: `M${f(x)} ${f(y - h)}l${f(h * 0.66)} ${f(h * 0.22)}l${f(-h * 0.66)} ${f(h * 0.22)}Z`,
});

const gridPath = (W: number, H: number) =>
  `M0 ${f(H * 0.33)}H${W}M0 ${f(H * 0.72)}H${W}M${f(W * 0.25)} 0V${H}M${f(W * 0.58)} 0V${H}M${f(W * 0.9)} 0V${H}`;

/** Compass rose paths, centred on (0, 0). */
export const compassPaths = (s: number) => ({
  ns: `M0 ${f(-s * 1.35)}L${f(s * 0.28)} 0L0 ${f(s * 1.35)}L${f(-s * 0.28)} 0Z`,
  ew: `M${f(-s * 1.35)} 0L0 ${f(s * 0.28)}L${f(s * 1.35)} 0L0 ${f(-s * 0.28)}Z`,
});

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

  const t = progress.complete
    ? 1
    : progress.enrolled
      ? 0.14 + 0.72 * clamp01(progress.pct)
      : 0;
  let routeDone: string | null = null;
  let routeRest: string | null = route;
  if (t >= 1) {
    routeDone = route;
    routeRest = null;
  } else if (t > 0) {
    const [a, b] = splitBez(p0, p1, p2, p3, t);
    routeDone = cubic(a);
    routeRest = cubic(b);
  }

  let boat: Boat | null = null;
  if (progress.enrolled && !progress.complete) {
    const [bx, by] = bez(p0, p1, p2, p3, t);
    boat = boatAt(bx, by, BOAT_S, bezTan(p0, p1, p2, p3, t));
  }

  let flag: CoverArtGeometry["flag"] = null;
  if (progress.complete) {
    flag = flagPaths(cx + r * 0.64, cy - r * 0.02, 19);
  }

  const flip = rand() < 0.4;

  // Added after the original draws, so an island keeps its shape and place.
  const isx = W * (0.08 + rand() * 0.22);
  const isy = rand() < 0.5 ? H * 0.2 : H * 0.84;
  const isr = 6 + rand() * 3;
  const ish = islandShape(rand, 6);
  const island = islandGeometry(cx, cy, r, shape, rand, {
    badgeR: BADGE_R,
    treesN: 7,
  });
  const islet = {
    shallow: blob(isx, isy, isr * 1.7, ish, SQUASH),
    sand: blob(isx, isy, isr * 1.15, ish, SQUASH),
    land: blob(isx, isy, isr, ish, SQUASH),
    trees: scatterTrees(isx, isy, isr, ish, rand, 2, 0),
  };

  return {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    grid: gridPath(W, H),
    waves,
    island,
    shallow: island.shallow,
    sand: island.sand,
    land: island.land,
    contour: island.contour,
    islet,
    badge: island.badge,
    route,
    routeDone,
    routeRest,
    landing: { x: p3[0], y: p3[1], r: 2 },
    // Outside the mirrored group, so already on the side the flip leaves free.
    compass: { x: flip ? W - 16 : 16, y: H - 16, s: 5 },
    boat,
    flag,
    flip,
    glyph: { cx: flip ? W - cx : cx, cy, size: GLYPH_SIZE },
  };
}

/* ------------------------------------------------------------------ */
/* Chain of islands (playlist and voyage covers)                       */
/* ------------------------------------------------------------------ */

const CHAIN_BADGE_R = 10;
const CHAIN_BOAT_S = 12;
const CHAIN_GLYPH_SIZE = 12;
const CHAIN_MARGIN = 14;

export interface ChainIsland extends IslandGeometry {
  cx: number;
  cy: number;
  r: number;
  done: boolean;
  current: boolean;
  flag: { pole: string; flag: string } | null;
  /** Radius of the dashed "you are here" ring. */
  hereR: number;
}

export interface ChainGeometry {
  viewBox: string;
  width: number;
  height: number;
  grid: string;
  waves: string[];
  islands: ChainIsland[];
  /** One per gap between islands; solid when the next island is done. */
  segments: { d: string; done: boolean }[];
  boat: Boat | null;
  compass: Compass;
  glyphSize: number;
  /** Bottom-right chip for the islands that do not fit. */
  more: { x: number; y: number; w: number; h: number; label: string } | null;
}

export function chainGeometry({
  slug,
  done,
  started,
  more = 0,
}: {
  slug: string;
  /** One flag per island, at most CHAIN_MAX are drawn. */
  done: boolean[];
  /** True once the learner has begun; defaults to "any island done". */
  started?: boolean;
  more?: number;
}): ChainGeometry {
  const rand = seeded(hashStr(slug) || 11);
  const [W, H] = [BANNER_W, BANNER_H];
  const flags = done.slice(0, CHAIN_MAX);
  const n = flags.length;

  const pts = flags.map((_, i) => ({
    x: W * (0.13 + (0.74 * i) / Math.max(1, n - 1)),
    y: H * (0.5 + (i % 2 ? -1 : 1) * (0.12 + rand() * 0.08)),
  }));
  const radii = pts.map(() => 15 + rand() * 3);
  // The favourite button sits in the top-right corner: keep islands out of it.
  pts.forEach((p, i) => {
    if (p.x + radii[i] > W - 56 && p.y - radii[i] < 44)
      p.y = Math.max(p.y, H * 0.6);
  });

  const waves: string[] = [];
  for (let i = 0; i < 60 && waves.length < 8; i++) {
    const x = 6 + rand() * (W - 22);
    const y = 8 + rand() * (H - 16);
    if (pts.some((p) => Math.hypot(x + 6 - p.x, (y - p.y) / SQUASH) < 30))
      continue;
    waves.push(waveMark(x, y, 12));
  }

  const anyDone = flags.some(Boolean);
  const isStarted = started ?? anyDone;
  const firstOpen = flags.indexOf(false);

  const segments = pts.slice(0, -1).map((a, i) => {
    const b = pts[i + 1];
    const bend = i % 2 ? 14 : -14;
    return {
      d: `M${f(a.x + CHAIN_MARGIN)} ${f(a.y)}Q${f((a.x + b.x) / 2)} ${f((a.y + b.y) / 2 + bend)} ${f(b.x - CHAIN_MARGIN)} ${f(b.y)}`,
      done: flags[i + 1],
    };
  });

  const islands: ChainIsland[] = pts.map((p, i) => {
    const r = radii[i];
    const shape = islandShape(rand);
    const geo = islandGeometry(p.x, p.y, r, shape, rand, {
      badgeR: CHAIN_BADGE_R,
      treesN: 4,
    });
    return {
      ...geo,
      cx: p.x,
      cy: p.y,
      r,
      done: flags[i],
      current: isStarted && i === firstOpen,
      flag: flags[i]
        ? flagPaths(
            p.x + CHAIN_BADGE_R * 0.75,
            p.y - CHAIN_BADGE_R * 0.3,
            CHAIN_BADGE_R * 1.4,
          )
        : null,
      hereR: CHAIN_BADGE_R + 4,
    };
  });

  let boat: Boat | null = null;
  if (isStarted && firstOpen > 0) {
    const a = pts[firstOpen - 1];
    const b = pts[firstOpen];
    boat = boatAt(
      a.x + (b.x - a.x) * 0.62,
      (a.y + b.y) / 2 + ((firstOpen - 1) % 2 ? 14 : -14) * 0.5,
      CHAIN_BOAT_S,
      [b.x - a.x, 0],
    );
  }

  return {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    grid: gridPath(W, H),
    waves,
    islands,
    segments,
    boat,
    compass: { x: 16, y: H - 14, s: 5 },
    glyphSize: CHAIN_GLYPH_SIZE,
    more:
      more > 0
        ? { x: W - 34, y: H - 22, w: 26, h: 15, label: `+${more}` }
        : null,
  };
}
