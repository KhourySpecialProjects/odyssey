import { cn } from "@/lib/utils";
import { coverArtGeometry, type CoverProgress } from "@/lib/cover-art";
import { FOCUS_ICONS } from "./content-card";

/** The Odyssey sail mark (viewBox 34 20 156 156), drawn in the current colour. */
const SAIL_PATHS = [
  "M42.9597 142.397C65.2693 115.837 75.9204 63.5456 78.6662 39.0664C78.7191 38.5946 79.3377 38.4809 79.5848 38.887C103.772 78.6532 94.7779 126.739 87.016 146.448C86.9157 146.703 86.6347 146.813 86.3784 146.716C71.5974 141.123 52.4669 141.962 43.4307 143.241C42.9659 143.306 42.658 142.757 42.9597 142.397Z",
  "M93.3006 148.372C115.912 95.4475 93.7047 44.9461 78.1555 25.3824C77.8401 24.9855 78.2695 24.4296 78.7475 24.5983C152.982 50.8002 173.648 112.382 174.778 140.831C174.792 141.189 174.431 141.421 174.096 141.294C144.219 129.982 109.155 141.328 93.9998 149.045C93.5761 149.261 93.1138 148.809 93.3006 148.372Z",
];

interface CoverArtProps {
  slug: string;
  focusArea: string;
  /** SVG data URL from `emblemToDataUrl`; the focus-area icon is used without it. */
  emblemUrl?: string | null;
  progress?: CoverProgress;
}

const NO_PROGRESS: CoverProgress = {
  enrolled: false,
  complete: false,
  pct: 0,
};

/**
 * Example 1's cover: a small sea chart with one island in the droplet's subject
 * colours (set by `cardToneClass` on the wrapper). Seeded by slug, so a droplet
 * always looks the same. Decorative. The motion classes need the card to be a
 * `group`; they only run when the user has not asked for reduced motion.
 */
export function CoverArt({
  slug,
  focusArea,
  emblemUrl,
  progress = NO_PROGRESS,
}: CoverArtProps) {
  const g = coverArtGeometry({ slug, kind: "banner", progress });
  const FocusIcon = FOCUS_ICONS[focusArea] ?? FOCUS_ICONS.technical;
  const { cx: gx, cy: gy, size } = g.glyph;
  const maskId = `cover-emblem-${slug.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      viewBox={g.viewBox}
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <rect
        width={g.width}
        height={g.height}
        fill="rgb(var(--cov-sea))"
        stroke="none"
      />
      <g transform={g.flip ? `matrix(-1 0 0 1 ${g.width} 0)` : undefined}>
        <g
          data-testid="cover-waves"
          className="transition-transform duration-500 motion-safe:group-hover:translate-x-[5px]"
        >
          {g.waves.map((d, i) => (
            <path
              key={i}
              d={d}
              stroke="rgb(var(--cov-shallow))"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ))}
        </g>
        <path
          data-testid="cover-route"
          d={g.route}
          stroke="rgb(var(--cov-ink))"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="1 6"
          strokeLinecap="round"
        />
        <g
          data-testid="cover-island"
          className="transition-transform duration-500 motion-safe:group-hover:-translate-y-[3px]"
        >
          <path d={g.shallow} fill="rgb(var(--cov-shallow))" />
          <path d={g.sand} fill="rgb(var(--island-sand))" />
          <path d={g.land} fill="rgb(var(--cov-land))" />
          <path
            d={g.contour}
            stroke="rgb(var(--cov-core))"
            strokeOpacity="0.7"
            strokeWidth="1.4"
          />
          <circle
            cx={g.badge.cx}
            cy={g.badge.cy}
            r={g.badge.r}
            fill="rgb(var(--bg-raised))"
          />
          {g.flag && (
            <g data-testid="cover-flag">
              <path
                d={g.flag.pole}
                stroke="rgb(var(--cov-ink))"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path d={g.flag.flag} fill="rgb(var(--island-flag))" />
            </g>
          )}
        </g>
        {g.boat && (
          <svg
            data-testid="cover-boat"
            x={g.boat.x}
            y={g.boat.y}
            width={g.boat.size}
            height={g.boat.size}
            viewBox="34 20 156 156"
            fill="rgb(var(--cov-ink))"
            stroke="none"
          >
            {SAIL_PATHS.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
        )}
      </g>
      {/* Glyph: never mirrored, so its x is computed instead of transformed. */}
      <g
        data-testid="cover-glyph"
        className="transition-transform duration-500 motion-safe:group-hover:-translate-y-[3px]"
      >
        {emblemUrl ? (
          <>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              style={{ maskType: "alpha" }}
            >
              <image
                href={emblemUrl}
                x={gx - size / 2}
                y={gy - size / 2}
                width={size}
                height={size}
              />
            </mask>
            <rect
              data-testid="card-emblem"
              x={gx - size / 2}
              y={gy - size / 2}
              width={size}
              height={size}
              fill="rgb(var(--cov-ink))"
              stroke="none"
              mask={`url(#${maskId})`}
            />
          </>
        ) : (
          <FocusIcon
            data-testid="card-focus-icon"
            x={gx - size / 2}
            y={gy - size / 2}
            width={size}
            height={size}
            className={cn("text-cov-ink")}
            strokeWidth={2}
          />
        )}
      </g>
    </svg>
  );
}
