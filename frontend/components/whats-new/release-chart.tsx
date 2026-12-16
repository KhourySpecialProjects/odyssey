import type { ComponentType, SVGProps } from "react";
import {
  IconClipboardCheck,
  IconCompass,
  IconFlame,
  IconNotes,
  IconSparkles,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { BANNER_H, BANNER_W, chainGeometry } from "@/lib/cover-art";
import type { Highlight } from "@/lib/whats-new";
import {
  BadgeDisc,
  ChartGrid,
  ChartWaves,
  CompassRose,
  Flag,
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

/** The release as a sea chart: one island per headline feature, each labelled with a link to its section. */
export function ReleaseChart({ highlights }: { highlights: Highlight[] }) {
  const g = chainGeometry({
    slug: "odyssey-v3",
    done: highlights.map(() => true),
  });

  return (
    <div className="relative">
      <div className="cov-technical-skill bg-cov-sea relative aspect-[320/112] w-full overflow-hidden rounded-lg border">
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          viewBox={g.viewBox}
          fill="none"
        >
          <ChartGrid d={g.grid} />
          <ChartWaves waves={g.waves} />
          {g.segments.map((seg, i) => (
            <RoutePath
              key={i}
              d={seg.d}
              done={seg.done}
              testId="release-route"
            />
          ))}
          {g.islands.map((island, i) => {
            const h = highlights[i];
            const Glyph = ICONS[h.id] ?? IconSparkles;
            const size = g.glyphSize;
            return (
              <g key={h.id} className={h.tone}>
                <IslandBody island={island} />
                <BadgeDisc {...island.badge} />
                <Glyph
                  x={island.cx - size / 2}
                  y={island.cy - size / 2}
                  width={size}
                  height={size}
                  strokeWidth={2}
                  className="text-cov-ink"
                />
                {island.flag && <Flag {...island.flag} />}
              </g>
            );
          })}
          {g.boat && <SailBoat boat={g.boat} />}
          <CompassRose {...g.compass} />
        </svg>
      </div>
      <nav aria-label="Highlights in this release">
        <ul className="mt-4 flex flex-wrap gap-2 md:absolute md:inset-0 md:mt-0 md:block">
          {g.islands.map((island, i) => {
            const h = highlights[i];
            return (
              <li
                key={h.id}
                className="md:absolute md:-translate-x-1/2"
                style={{
                  left: pct(island.cx, BANNER_W),
                  top: pct(island.cy + island.r + 3, BANNER_H),
                }}
              >
                <a
                  href={`#${h.id}`}
                  className={cn(
                    "border-strong bg-raised text-ui text-ink inline-flex rounded-md border px-2.5 py-1 font-semibold whitespace-nowrap shadow-xs",
                    "hover:text-accent-text hover:underline",
                    "focus-visible:outline-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
                  )}
                >
                  {h.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
