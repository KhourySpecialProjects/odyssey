import type { ComponentType, SVGProps } from "react";
import {
  coverArtGeometry,
  compassPaths,
  type Boat,
  type Compass,
  type CoverProgress,
  type Dot,
  type IslandGeometry,
} from "@/lib/cover-art";
import { FOCUS_ICONS } from "./content-card";

/** The full Odyssey mark (two sails and the hull; viewBox 34 20 156 156), drawn in the current colour. */
export const SAIL_PATHS = [
  "M42.9597 142.397C65.2693 115.837 75.9204 63.5456 78.6662 39.0664C78.7191 38.5946 79.3377 38.4809 79.5848 38.887C103.772 78.6532 94.7779 126.739 87.016 146.448C86.9157 146.703 86.6347 146.813 86.3784 146.716C71.5974 141.123 52.4669 141.962 43.4307 143.241C42.9659 143.306 42.658 142.757 42.9597 142.397Z",
  "M93.3006 148.372C115.912 95.4475 93.7047 44.9461 78.1555 25.3824C77.8401 24.9855 78.2695 24.4296 78.7475 24.5983C152.982 50.8002 173.648 112.382 174.778 140.831C174.792 141.189 174.431 141.421 174.096 141.294C144.219 129.982 109.155 141.328 93.9998 149.045C93.5761 149.261 93.1138 148.809 93.3006 148.372Z",
  "M185.15 149.731L39.9206 154.446C39.5241 154.459 39.2998 154.906 39.5266 155.232L50.1328 170.452C50.2263 170.587 50.3795 170.666 50.5431 170.666H163.011C163.071 170.666 163.133 170.655 163.19 170.633C180.461 164.047 185.292 154.612 185.645 150.227C185.668 149.945 185.433 149.722 185.15 149.731Z",
];

const INK = "rgb(var(--cov-ink))";

/** The dashed chart grid behind everything. */
export function ChartGrid({ d }: { d: string }) {
  return (
    <path
      data-testid="cover-grid"
      d={d}
      stroke={INK}
      strokeOpacity="0.07"
      strokeWidth="0.6"
      strokeDasharray="2 3"
    />
  );
}

export function ChartWaves({ waves }: { waves: string[] }) {
  return (
    <g
      data-testid="cover-waves"
      className="transition-transform duration-500 motion-safe:group-hover:translate-x-[5px]"
    >
      {waves.map((d, i) => (
        <path
          key={i}
          d={d}
          stroke={INK}
          strokeOpacity="0.32"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}

export function CompassRose({ x, y, s }: Compass) {
  const { ns, ew } = compassPaths(s);
  return (
    <g data-testid="cover-compass" transform={`translate(${x} ${y})`}>
      <circle r={s} stroke={INK} strokeOpacity="0.3" strokeWidth="0.7" />
      <path d={ns} fill={INK} fillOpacity="0.35" stroke="none" />
      <path d={ew} fill={INK} fillOpacity="0.2" stroke="none" />
      <text
        y={-s * 1.55}
        textAnchor="middle"
        fill={INK}
        fillOpacity="0.5"
        stroke="none"
        style={{ font: "600 5px system-ui" }}
      >
        N
      </text>
    </g>
  );
}

const Tree = ({ x, y, r }: Dot) => (
  <>
    <circle cx={x + 0.8} cy={y + 0.9} r={r} fill={INK} fillOpacity="0.18" />
    <circle cx={x} cy={y} r={r} fill="rgb(var(--cov-core))" />
    <circle
      cx={x - r * 0.3}
      cy={y - r * 0.3}
      r={r * 0.38}
      fill="rgb(var(--cov-land))"
      fillOpacity="0.7"
    />
  </>
);

/** Depth rings, shallows, rocks, sand, land, contour and trees of one island. */
export function IslandBody({ island }: { island: IslandGeometry }) {
  return (
    <>
      {island.depth.map((d, i) => (
        <path
          key={i}
          data-testid="cover-depth"
          d={d}
          stroke="rgb(var(--cov-shallow))"
          strokeWidth="0.9"
          strokeDasharray="1.5 2.5"
          strokeOpacity={i === 1 ? 0.55 : 1}
        />
      ))}
      <path d={island.shallow} fill="rgb(var(--cov-shallow))" />
      {island.rocks.map((d, i) => (
        <circle
          key={i}
          data-testid="cover-rock"
          cx={d.x}
          cy={d.y}
          r={d.r}
          fill={INK}
          fillOpacity="0.3"
        />
      ))}
      <path d={island.sand} fill="rgb(var(--cov-sand))" />
      <path d={island.land} fill="rgb(var(--cov-land))" />
      <path
        d={island.contour}
        stroke="rgb(var(--cov-core))"
        strokeOpacity="0.75"
        strokeWidth="1.1"
      />
      {island.trees.map((t, i) => (
        <g key={i} data-testid="cover-tree">
          <Tree {...t} />
        </g>
      ))}
    </>
  );
}

/** The badge seal's blue (`BadgeFrame`), for the disc's ring. */
const BADGE_BLUE = "#2d7597";

/** White badge ringed in badge blue, on a soft shadow. */
export function BadgeDisc({
  cx,
  cy,
  r,
}: {
  cx: number;
  cy: number;
  r: number;
}) {
  return (
    <>
      <circle cx={cx + 0.6} cy={cy + 1} r={r} fill={INK} fillOpacity="0.2" />
      <circle
        data-testid="badge-disc"
        cx={cx}
        cy={cy}
        r={r}
        fill="rgb(var(--bg-raised))"
        stroke={BADGE_BLUE}
        strokeWidth="1.4"
      />
    </>
  );
}

export function Flag({
  pole,
  flag,
  testId = "cover-flag",
}: {
  pole: string;
  flag: string;
  testId?: string;
}) {
  return (
    <g data-testid={testId}>
      <path d={pole} stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      <path d={flag} fill="rgb(var(--cov-flag))" stroke="none" />
    </g>
  );
}

/**
 * The Odyssey sail mark as the boat, as in example 1: small, upright on the
 * route and facing the way it travels (mirrored when it heads left).
 */
export function SailBoat({
  boat,
  testId = "cover-boat",
}: {
  boat: Boat;
  testId?: string;
}) {
  const { x, y, size: w, dir } = boat;
  return (
    <g data-testid={testId} data-dir={dir} transform={`translate(${x} ${y})`}>
      <svg
        x={-w / 2}
        y={-w * 0.88}
        width={w}
        height={w}
        viewBox="34 20 156 156"
        fill={INK}
        stroke="none"
      >
        <g transform={dir < 0 ? "matrix(-1 0 0 1 224 0)" : undefined}>
          {SAIL_PATHS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </svg>
    </g>
  );
}

/** The sailed stretch of a route is solid, the rest dotted. */
export function RoutePath({
  d,
  done,
  testId,
}: {
  d: string;
  done: boolean;
  testId: string;
}) {
  return (
    <path
      data-testid={testId}
      d={d}
      stroke={INK}
      strokeOpacity={done ? 0.75 : 0.5}
      strokeWidth={done ? 1.6 : 1.5}
      strokeDasharray={done ? undefined : "0.1 4"}
      strokeLinecap="round"
    />
  );
}

type FocusIconType = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

/** A badge's emblem (an SVG mask filled with the card's ink) or the focus-area icon. */
export function BadgeGlyph({
  maskId,
  emblemUrl,
  focusArea,
  cx,
  cy,
  size,
  emblemTestId = "card-emblem",
  iconTestId = "card-focus-icon",
}: {
  maskId: string;
  emblemUrl?: string | null;
  focusArea: string;
  cx: number;
  cy: number;
  size: number;
  emblemTestId?: string;
  iconTestId?: string;
}) {
  const FocusIcon = (FOCUS_ICONS[focusArea] ??
    FOCUS_ICONS.technical) as FocusIconType;
  const x = cx - size / 2;
  const y = cy - size / 2;
  if (!emblemUrl)
    return (
      <FocusIcon
        data-testid={iconTestId}
        x={x}
        y={y}
        width={size}
        height={size}
        className="text-cov-ink"
        strokeWidth={2}
      />
    );
  return (
    <>
      <mask
        id={maskId}
        maskUnits="userSpaceOnUse"
        style={{ maskType: "alpha" }}
      >
        <image href={emblemUrl} x={x} y={y} width={size} height={size} />
      </mask>
      <rect
        data-testid={emblemTestId}
        x={x}
        y={y}
        width={size}
        height={size}
        fill={INK}
        stroke="none"
        mask={`url(#${maskId})`}
      />
    </>
  );
}

interface CoverArtProps {
  slug: string;
  focusArea: string;
  /** SVG data URL from `emblemToDataUrl`; the focus-area icon is used without it. */
  emblemUrl?: string | null;
  progress?: CoverProgress;
  /** "slice" fills the box and crops; "meet" shows the whole chart. */
  fit?: "slice" | "meet";
}

const NO_PROGRESS: CoverProgress = {
  enrolled: false,
  complete: false,
  pct: 0,
};

/**
 * The droplet cover: a top-down sea chart with one island in the droplet's
 * card colours (set by `cardToneClass` on the wrapper). Seeded by slug, so a
 * droplet always looks the same. The route runs solid to the boat and dotted
 * beyond; the boat is the Odyssey sail mark. Decorative. The motion classes
 * need the card to be a `group`; they only run when the user has not asked for
 * reduced motion.
 */
export function CoverArt({
  slug,
  focusArea,
  emblemUrl,
  progress = NO_PROGRESS,
  fit = "slice",
}: CoverArtProps) {
  const g = coverArtGeometry({ slug, kind: "banner", progress });
  const { cx: gx, cy: gy, size } = g.glyph;
  const maskId = `cover-emblem-${slug.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      viewBox={g.viewBox}
      preserveAspectRatio={`xMidYMid ${fit}`}
      fill="none"
    >
      <rect
        width={g.width}
        height={g.height}
        fill="rgb(var(--cov-sea))"
        stroke="none"
      />
      <g transform={g.flip ? `matrix(-1 0 0 1 ${g.width} 0)` : undefined}>
        <ChartGrid d={g.grid} />
        <ChartWaves waves={g.waves} />
        <g data-testid="cover-islet">
          <path d={g.islet.shallow} fill="rgb(var(--cov-shallow))" />
          <path d={g.islet.sand} fill="rgb(var(--cov-sand))" />
          <path d={g.islet.land} fill="rgb(var(--cov-land))" />
          {g.islet.trees.map((t, i) => (
            <Tree key={i} {...t} />
          ))}
        </g>
        <g
          data-testid="cover-island"
          className="transition-transform duration-500 motion-safe:group-hover:-translate-y-[3px]"
        >
          <IslandBody island={g.island} />
          <BadgeDisc {...g.badge} />
          {g.flag && <Flag {...g.flag} />}
        </g>
        <RoutePath d={g.route} done={false} testId="cover-route" />
        <circle
          cx={g.landing.x}
          cy={g.landing.y}
          r={g.landing.r}
          fill={INK}
          fillOpacity="0.5"
          stroke="none"
        />
        {g.boat && <SailBoat boat={g.boat} />}
      </g>
      <CompassRose {...g.compass} />
      {/* Glyph: never mirrored, so its x is computed instead of transformed. */}
      <g
        data-testid="cover-glyph"
        className="transition-transform duration-500 motion-safe:group-hover:-translate-y-[3px]"
      >
        <BadgeGlyph
          maskId={maskId}
          emblemUrl={emblemUrl}
          focusArea={focusArea}
          cx={gx}
          cy={gy}
          size={size}
        />
      </g>
    </svg>
  );
}
