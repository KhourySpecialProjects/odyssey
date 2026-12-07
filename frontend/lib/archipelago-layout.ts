/**
 * Deterministic island layout for the playlist card's archipelago (ODY-1035).
 * Pure: the same slug and island count always give the same drawing.
 */

export const ARCHIPELAGO_W = 320;
export const ARCHIPELAGO_H = 112;
export const MAX_ISLANDS = 5;

export interface IslandPoint {
  x: number;
  y: number;
  r: number;
}

/** FNV-1a hash of the slug, as a number in [0, 1). */
export function seededRandom(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function layoutIslands(slug: string, count: number): IslandPoint[] {
  const n = Math.min(count, MAX_ISLANDS);
  const r = seededRandom(slug);
  const radius = n > 3 ? 13 : 16;
  return Array.from({ length: n }, (_, i) => {
    const x =
      n === 1
        ? ARCHIPELAGO_W / 2
        : ARCHIPELAGO_W * (0.15 + (0.7 * i) / (n - 1));
    let y = ARCHIPELAGO_H * (0.5 + 0.15 * Math.sin(i * 1.7 + 0.5 + r * 0.5));
    // Keep the top-right corner clear for the action button.
    if (x > ARCHIPELAGO_W * 0.7) y = Math.max(y, ARCHIPELAGO_H * 0.56);
    return { x, y, r: radius };
  });
}

const f = (v: number) => Math.round(v * 100) / 100;

/** One smooth curve (Catmull-Rom as cubic Beziers) off the left edge, through the islands, off the right edge. */
export function routePath(points: IslandPoint[]): string {
  if (points.length === 0) return "";
  const pts = [
    { x: -12, y: points[0].y },
    ...points,
    { x: ARCHIPELAGO_W + 12, y: points[points.length - 1].y },
  ];
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return d;
}
