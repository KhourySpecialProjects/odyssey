import type { ComponentType, SVGProps } from "react";
import {
  IconClipboardCheck,
  IconCompass,
  IconFlame,
  IconNotes,
  IconSparkles,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import {
  BANNER_H,
  BANNER_W,
  chainGeometry,
  flagPaths,
  type Boat,
  type ChainIsland,
} from "@/lib/cover-art";
import type { Highlight } from "@/lib/whats-new";
import {
  ChartGrid,
  ChartWaves,
  Flag,
  CompassRose,
  IslandBody,
  RoutePath,
  SailBoat,
} from "@/components/explore/cover-art";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const ICONS: Record<string, Icon> = {
  review: IconClipboardCheck,
  mentor: IconSparkles,
  home: IconCompass,
  notes: IconNotes,
  streaks: IconFlame,
};

const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;

/** Points along a closed blob path ("M x y" then cubic "C" segments). */
function outline(d: string): [number, number][] {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const pts: [number, number][] = [];
  let [x0, y0] = [n[0], n[1]];
  for (let i = 2; i + 5 < n.length; i += 6) {
    const [ax, ay, bx, by, x, y] = n.slice(i, i + 6);
    for (let t = 0.05; t <= 1.001; t += 0.05) {
      const u = 1 - t;
      pts.push([
        u * u * u * x0 +
          3 * u * u * t * ax +
          3 * u * t * t * bx +
          t * t * t * x,
        u * u * u * y0 +
          3 * u * u * t * ay +
          3 * u * t * t * by +
          t * t * t * y,
      ]);
    }
    [x0, y0] = [x, y];
  }
  return pts;
}

/** The path scaled by s about (cx, cy), then moved so that point lands on (ox, oy). */
function scaleAbout(
  d: string,
  s: number,
  [cx, cy]: [number, number],
  [ox, oy]: [number, number] = [cx, cy],
) {
  let i = 0;
  return d.replace(/-?\d+(?:\.\d+)?/g, (v) =>
    (i++ % 2 ? oy + (Number(v) - cy) * s : ox + (Number(v) - cx) * s).toFixed(
      2,
    ),
  );
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function bbox(d: string): Rect {
  const pts = outline(d);
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

const FLAG_H = 14;

/** The badge: the island's own land shape, scaled down around its centre. */
const BADGE_R = 11;
const badgePath = (island: ChainIsland, r = BADGE_R, at?: [number, number]) =>
  scaleAbout(island.land, r / island.r, [island.cx, island.cy], at);

/** Where to plant the flag: on the land right of the badge, at the height with the most room. */
function flagSpot(island: ChainIsland) {
  const land = outline(island.land);
  const badge = outline(badgePath(island));
  // Rightmost point of a shape between two heights
  const rightmost = (pts: [number, number][], y0: number, y1: number) =>
    Math.max(
      ...pts
        .filter(([px, py]) => px > island.cx && py > y0 - 0.8 && py < y1 + 0.8)
        .map(([px]) => px),
    );
  let best = { x: island.cx + BADGE_R, y: island.cy + 2, room: -Infinity };
  for (let y = island.cy - 3; y <= island.cy + 8; y += 0.5) {
    // The pole rises FLAG_H from its base, so clear the badge along all of it
    const clear = rightmost(badge, y - FLAG_H, y) + 1.5;
    const edge = rightmost(land, y, y);
    if (edge - clear > best.room)
      best = { x: (clear + edge) / 2, y, room: edge - clear };
  }
  return best;
}

const flagXY = (island: ChainIsland): [number, number] => {
  const spot = flagSpot(island);
  return [spot.x, spot.y];
};

const nums = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

/** Points along a route's quadratic curve ("M x y Q cx cy x y"). */
function routePoints(d: string): [number, number][] {
  const [x0, y0, cx, cy, x1, y1] = nums(d);
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const u = 1 - t;
    return [
      u * u * x0 + 2 * u * t * cx + t * t * x1,
      u * u * y0 + 2 * u * t * cy + t * t * y1,
    ];
  });
}

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Wave marks (12 wide, from "M x y") clear of the routes, boat, compass and labels. */
function openWaves(
  waves: string[],
  routes: string[],
  boat: Boat,
  compass: { x: number; y: number },
  labels: Box[],
) {
  const route = routes.flatMap(routePoints);
  return waves.filter((w) => {
    const [x, y] = nums(w);
    const near = ([px, py]: [number, number], r: number) =>
      Math.hypot(x + 6 - px, y - py) < r;
    const onLabel = labels.some(
      (b) => x + 12 > b.x0 && x < b.x1 && y > b.y0 - 2 && y < b.y1 + 2,
    );
    return (
      !route.some((pt) => near(pt, 7)) &&
      !near([boat.x, boat.y - 8], 14) &&
      !near([compass.x, compass.y], 16) &&
      !onLabel
    );
  });
}

/** The glyph turns dark navy as the light blue rises past it, and back as it drains. */
const ACTIVE_GLYPH =
  "motion-safe:transition-colors motion-safe:duration-fast group-hover/island:text-[rgb(var(--cov-on-fill))] group-focus-visible/island:text-[rgb(var(--cov-on-fill))]";

/** Hover or keyboard focus on an entry: a light blue rises from the bottom of the badge. */
function RisingFill({ id, d }: { id: string; d: string }) {
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      {/* Clip on a group, so the badge stays fixed while the blue rises (200ms) or drains (150ms) */}
      <g clipPath={`url(#${id})`}>
        <rect
          {...bbox(d)}
          fill="rgb(var(--cov-fill))"
          className="motion-safe:duration-fast motion-safe:group-hover/island:duration-base motion-safe:group-focus-visible/island:duration-base origin-bottom scale-y-0 ease-out [transform-box:fill-box] group-hover/island:scale-y-100 group-focus-visible/island:scale-y-100 motion-safe:transition-transform"
        />
      </g>
    </>
  );
}

/** One island: its body, badge, glyph and, on the last, the flag. */
function IslandArt({
  island,
  h,
  glyph,
  last,
  idPrefix,
}: {
  island: ChainIsland;
  h: Highlight;
  glyph: number;
  last: boolean;
  /** Keeps clip-path ids unique when the island is drawn twice */
  idPrefix: string;
}) {
  const Glyph = ICONS[h.id] ?? IconSparkles;
  const badge = badgePath(island);
  return (
    <g
      className={cn(
        h.tone,
        "duration-base motion-safe:transition-transform motion-safe:group-hover/island:-translate-y-px motion-safe:group-focus-visible/island:-translate-y-px",
      )}
    >
      <IslandBody island={island} />
      <path
        d={badgePath(island, BADGE_R, [island.cx + 0.6, island.cy + 1])}
        fill="rgb(var(--cov-ink))"
        fillOpacity="0.2"
      />
      <path data-testid="badge-disc" d={badge} fill="rgb(var(--bg-raised))" />
      <RisingFill id={`${idPrefix}-${h.id}-fill`} d={badge} />
      {/* A thinner, paler ring than the Explore cards' badge, over the fill */}
      <path
        d={badge}
        fill="none"
        stroke="var(--accent-soft-border)"
        strokeWidth="0.8"
      />
      <Glyph
        x={island.cx - glyph / 2}
        y={island.cy - glyph / 2}
        width={glyph}
        height={glyph}
        strokeWidth={2}
        className={cn("text-cov-ink", ACTIVE_GLYPH)}
      />
      {last && (
        // Journey's end: an Odyssey-blue flag on a pole in the
        // original flag amber (read here, before it's overridden)
        <g style={{ ["--cov-ink" as string]: "var(--cov-flag)" }}>
          <g style={{ ["--cov-flag" as string]: "var(--accent-text)" }}>
            <Flag {...flagPaths(...flagXY(island), FLAG_H)} />
          </g>
        </g>
      )}
    </g>
  );
}

// Chart lettering: a halo in the sea's colour keeps it legible over waves and routes
const HALO =
  "[text-shadow:0_0_3px_rgb(var(--cov-sea)),0_0_6px_rgb(var(--cov-sea)),0_0_10px_rgb(var(--cov-sea))]";

/**
 * The release as a sea chart and its table of contents: one island per
 * headline feature, named like a place on a chart.
 */
export function ReleaseChart({ highlights }: { highlights: Highlight[] }) {
  const g = chainGeometry({
    slug: "odyssey-v3",
    done: highlights.map(() => true),
  });
  // Each island keeps its own shape; the depth rings, trees and contour stay off
  const islands = g.islands.map((island) => ({
    ...island,
    depth: ["", ""] as [string, string],
    trees: [],
    contour: "",
  }));
  const last = islands.length - 1;
  // Each entry's window onto the chart: the island and its shallows
  const win = (island: ChainIsland) => island.r * 1.75;
  const labelTop = (island: ChainIsland) => island.cy + island.r * 1.32;
  // The Odyssey sail mark, setting out from the top-left corner
  const boat: Boat = { x: 26, y: 32, size: 16, dir: 1 };
  // Top right, clear of the labels along the bottom
  const compass = { ...g.compass, x: BANNER_W - 18, y: 18 };
  const waves = openWaves(
    g.waves,
    g.segments.map((seg) => seg.d),
    boat,
    compass,
    islands.map((island) => ({
      x0: island.cx - 26,
      x1: island.cx + 26,
      y0: labelTop(island),
      y1: labelTop(island) + 7,
    })),
  );

  return (
    <div>
      <div className="relative">
        <div className="cov-technical-skill bg-cov-sea relative aspect-[320/112] w-full overflow-hidden rounded-lg border">
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
            viewBox={g.viewBox}
            fill="none"
          >
            <ChartGrid d={g.grid} />
            <ChartWaves waves={waves} />
            {g.segments.map((seg, i) => (
              // Dotted, the open-route style, so the routes stay light
              <RoutePath
                key={i}
                d={seg.d}
                done={false}
                testId="release-route"
              />
            ))}
            {/* Below lg the islands are scenery; the list under the chart links */}
            <g className="lg:hidden">
              {islands.map((island, i) => (
                <IslandArt
                  key={highlights[i].id}
                  island={island}
                  h={highlights[i]}
                  glyph={g.glyphSize}
                  last={i === last}
                  idPrefix="scenery"
                />
              ))}
            </g>
            <g style={{ ["--cov-ink" as string]: "var(--accent-text)" }}>
              <SailBoat boat={boat} testId="release-boat" />
            </g>
            <CompassRose {...compass} />
          </svg>
          <nav
            aria-label="Highlights in this release"
            className="cov-technical-skill hidden lg:block"
          >
            <ul>
              {islands.map((island, i) => {
                const h = highlights[i];
                const R = win(island);
                return (
                  <li
                    key={h.id}
                    className="absolute"
                    style={{
                      left: pct(island.cx - R, BANNER_W),
                      top: pct(island.cy - R, BANNER_H),
                      width: pct(2 * R, BANNER_W),
                    }}
                  >
                    <a
                      href={`#${h.id}`}
                      className="group/island relative block outline-none"
                    >
                      <svg
                        aria-hidden="true"
                        className="block aspect-square w-full overflow-visible"
                        viewBox={`${island.cx - R} ${island.cy - R} ${2 * R} ${2 * R}`}
                        fill="none"
                      >
                        <IslandArt
                          island={island}
                          h={h}
                          glyph={g.glyphSize}
                          last={i === last}
                          idPrefix="entry"
                        />
                      </svg>
                      <span
                        className={cn(
                          "absolute left-1/2 -translate-x-1/2 text-center whitespace-nowrap",
                          HALO,
                        )}
                        style={{
                          top: pct(labelTop(island) - island.cy + R, 2 * R),
                        }}
                      >
                        <span className="text-card text-ink group-hover/island:text-accent-text group-focus-visible/island:outline-focus rounded-sm font-semibold underline-offset-4 group-hover/island:underline group-focus-visible/island:outline group-focus-visible/island:outline-2 group-focus-visible/island:outline-offset-2">
                          {h.label}
                        </span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>
      <nav aria-label="Highlights in this release" className="lg:hidden">
        <ul className="mt-4 divide-y border-y">
          {highlights.map((h, i) => {
            const Glyph = ICONS[h.id] ?? IconSparkles;
            // The island's own shape, centred in the icon's box
            const d = badgePath(islands[i], 10.5, [0, 0]);
            return (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  className="group/island focus-visible:outline-focus flex items-center gap-3 rounded-sm py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="-12 -12 24 24"
                    className={cn(h.tone, "size-9 shrink-0")}
                  >
                    <path d={d} fill="rgb(var(--cov-shallow))" />
                    <RisingFill id={`list-${h.id}-fill`} d={d} />
                    <Glyph
                      x={-5}
                      y={-5}
                      width={10}
                      height={10}
                      strokeWidth={2}
                      className={cn("text-cov-ink", ACTIVE_GLYPH)}
                    />
                  </svg>
                  <span className="text-body text-ink group-hover/island:text-accent-text font-semibold underline-offset-4 group-hover/island:underline">
                    {h.label}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
