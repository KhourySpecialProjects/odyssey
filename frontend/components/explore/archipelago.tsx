"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { cardTone, cardToneClass, DEFAULT_TONE_CLASS } from "@/lib/card-tone";
import { chainGeometry, CHAIN_MAX } from "@/lib/cover-art";
import type { Droplet } from "@/types";
import {
  BadgeDisc,
  BadgeGlyph,
  ChartGrid,
  ChartWaves,
  CompassRose,
  Flag,
  IslandBody,
  RoutePath,
  SailBoat,
} from "./cover-art";

export { CHAIN_MAX };

/** One island of a chain: a droplet, or a voyage node standing in for one. */
export interface ChainStop {
  key: string | number;
  /** `cov-<focus>-<type>` class of this island's own droplet. */
  toneClass: string;
  focusArea: string;
  emblemUrl?: string | null;
  done: boolean;
}

export type ArchipelagoDroplet = Pick<Droplet, "id"> &
  Parameters<typeof cardTone>[0] & { focusArea: string };

/** A playlist's droplets as chain stops, each in its own tone. */
export function dropletStops(
  droplets: ArchipelagoDroplet[],
  emblemUrls: Record<number, string> = {},
  finishedIds?: ReadonlySet<number>,
): ChainStop[] {
  return droplets.map((d) => ({
    key: d.id,
    toneClass: cardToneClass(d),
    focusArea: d.focusArea,
    emblemUrl: emblemUrls[d.id],
    done: finishedIds?.has(d.id) ?? false,
  }));
}

/** `cov-<focus>-<type>` of the first droplet, for the banner's sea. */
export const firstToneClass = (
  droplets: Parameters<typeof cardTone>[0][],
): string => (droplets[0] ? cardToneClass(droplets[0]) : DEFAULT_TONE_CLASS);

interface ArchipelagoProps {
  slug: string;
  stops: ChainStop[];
  /** Sets the sea colour (and the boat's); each island keeps its own. */
  toneClass: string;
  /** True once the learner has begun: shows the boat and the "you are here" ring. */
  started?: boolean;
  className?: string;
  /** "slice" fills the box and crops; "meet" shows the whole chart. */
  fit?: "slice" | "meet";
}

/**
 * The playlist and voyage banner: a sea chart with one island per droplet (at
 * most five, then a "+N" chip) joined by a route that is solid up to the
 * learner's progress. Decorative, so hidden from assistive tech; progress is
 * in the card's text.
 */
export function Archipelago({
  slug,
  stops,
  toneClass,
  started,
  className,
  fit = "slice",
}: ArchipelagoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const shown = stops.slice(0, CHAIN_MAX);
  const g = chainGeometry({
    slug,
    done: shown.map((s) => s.done),
    started,
    more: stops.length - shown.length,
  });

  return (
    <div
      data-testid="card-cover"
      aria-hidden="true"
      className={cn(
        toneClass,
        "bg-cov-sea relative -mx-5 -mt-5 h-[104px] flex-none overflow-hidden rounded-t-lg border-b",
        className,
      )}
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={g.viewBox}
        preserveAspectRatio={`xMidYMid ${fit}`}
        fill="none"
      >
        <ChartGrid d={g.grid} />
        <ChartWaves waves={g.waves} />
        {g.segments.map((seg, i) => (
          <g key={i} data-testid="archipelago-route" data-done={seg.done}>
            <RoutePath d={seg.d} done={seg.done} testId="archipelago-segment" />
          </g>
        ))}
        {g.islands.map((island, i) => {
          const stop = shown[i];
          return (
            <g
              key={stop.key}
              data-testid="archipelago-island"
              data-tone={stop.toneClass.replace("cov-", "")}
              className={cn(
                stop.toneClass,
                "transition-transform duration-500 motion-safe:group-hover:-translate-y-[2px]",
              )}
            >
              <IslandBody island={island} />
              {island.current && (
                <circle
                  data-testid="archipelago-here"
                  cx={island.cx}
                  cy={island.cy}
                  r={island.hereR}
                  stroke="rgb(var(--cov-flag))"
                  strokeWidth="1.4"
                  strokeDasharray="3 2"
                />
              )}
              <BadgeDisc {...island.badge} />
              <BadgeGlyph
                maskId={`${uid}-m${i}`}
                emblemUrl={stop.emblemUrl}
                focusArea={stop.focusArea}
                cx={island.cx}
                cy={island.cy}
                size={g.glyphSize}
                emblemTestId="archipelago-emblem"
                iconTestId="archipelago-focus-icon"
              />
              {island.flag && (
                <Flag {...island.flag} testId="archipelago-flag" />
              )}
            </g>
          );
        })}
        {g.boat && <SailBoat boat={g.boat} testId="archipelago-boat" />}
        <CompassRose {...g.compass} />
        {g.more && (
          <g data-testid="archipelago-more">
            <rect
              x={g.more.x}
              y={g.more.y}
              width={g.more.w}
              height={g.more.h}
              rx={7.5}
              fill="rgb(var(--bg-raised))"
              fillOpacity="0.92"
            />
            <text
              x={g.more.x + g.more.w / 2}
              y={g.more.y + g.more.h / 2 + 2.8}
              textAnchor="middle"
              fill="rgb(var(--cov-ink))"
              stroke="none"
              style={{ font: "600 8px system-ui" }}
            >
              {g.more.label}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
