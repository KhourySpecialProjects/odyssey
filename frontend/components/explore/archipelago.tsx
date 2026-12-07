"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { cardTone, cardToneClass } from "@/lib/card-tone";
import {
  ARCHIPELAGO_H,
  ARCHIPELAGO_W,
  MAX_ISLANDS,
  layoutIslands,
  routePath,
} from "@/lib/archipelago-layout";
import { FOCUS_ICONS } from "./content-card";
import type { Droplet } from "@/types";

export type ArchipelagoDroplet = Pick<Droplet, "id" | "tags" | "focusArea"> & {
  name?: string;
};

interface ArchipelagoProps {
  slug: string;
  droplets: ArchipelagoDroplet[];
  emblemUrls?: Record<number, string>;
  /** Ids of the droplets the learner has finished. */
  finishedIds?: ReadonlySet<number>;
  /** The next unfinished droplet, once the playlist is started. */
  nextId?: number | null;
}

/**
 * The playlist banner: its first five droplets as islands joined by a dotted
 * route. Each island wears its droplet's subject colours and picked-badge
 * emblem (or the focus-area icon). Decorative, so hidden from assistive tech.
 */
export function Archipelago({
  slug,
  droplets,
  emblemUrls = {},
  finishedIds,
  nextId = null,
}: ArchipelagoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const shown = droplets.slice(0, MAX_ISLANDS);
  const more = droplets.length - shown.length;
  const points = layoutIslands(slug, shown.length);
  const first = droplets[0];

  return (
    <div
      data-testid="card-cover"
      aria-hidden="true"
      className={cn(
        first ? cardToneClass(first) : "",
        first ? "bg-cov-sea" : "bg-muted",
        "relative -mx-5 -mt-5 h-[104px] flex-none overflow-hidden rounded-t-lg border-b",
      )}
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${ARCHIPELAGO_W} ${ARCHIPELAGO_H}`}
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {points.length > 0 && (
          <path
            data-testid="archipelago-route"
            d={routePath(points)}
            stroke="rgb(var(--cov-ink))"
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeDasharray="2 6"
            strokeLinecap="round"
          />
        )}
        {shown.map((droplet, i) => {
          const { x, y, r } = points[i];
          const emblemUrl = emblemUrls[droplet.id];
          const FocusIcon =
            FOCUS_ICONS[droplet.focusArea] ?? FOCUS_ICONS.technical;
          const badgeR = r * 0.62;
          const emblemSize = badgeR * 1.3;
          const finished = finishedIds?.has(droplet.id) ?? false;
          const maskId = `${uid}-m${i}`;
          return (
            <g
              key={droplet.id}
              data-testid="archipelago-island"
              data-tone={cardTone(droplet)}
              className={cardToneClass(droplet)}
            >
              <circle cx={x} cy={y} r={r + 5} fill="rgb(var(--cov-shallow))" />
              <circle cx={x} cy={y} r={r} fill="rgb(var(--cov-land))" />
              <circle cx={x} cy={y} r={badgeR} fill="rgb(var(--cov-core))" />
              {emblemUrl ? (
                <>
                  <mask
                    id={maskId}
                    maskUnits="userSpaceOnUse"
                    style={{ maskType: "alpha" }}
                  >
                    <image
                      data-testid="archipelago-emblem"
                      href={emblemUrl}
                      x={x - emblemSize / 2}
                      y={y - emblemSize / 2}
                      width={emblemSize}
                      height={emblemSize}
                    />
                  </mask>
                  <rect
                    x={x - emblemSize / 2}
                    y={y - emblemSize / 2}
                    width={emblemSize}
                    height={emblemSize}
                    fill="rgb(var(--cov-ink))"
                    mask={`url(#${maskId})`}
                  />
                </>
              ) : (
                <FocusIcon
                  data-testid="archipelago-focus-icon"
                  x={x - emblemSize / 2}
                  y={y - emblemSize / 2}
                  width={emblemSize}
                  height={emblemSize}
                  className="text-cov-ink"
                  strokeWidth={2}
                />
              )}
              {finished && (
                <g data-testid="archipelago-flag">
                  <path
                    d={`M${x + r * 0.35} ${y - r + 1} v-11`}
                    stroke="rgb(var(--cov-ink))"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M${x + r * 0.35} ${y - r - 10} h8 l-2.5 3 l2.5 3 h-8 z`}
                    fill="rgb(var(--cov-core))"
                    stroke="rgb(var(--cov-ink))"
                    strokeWidth="0.75"
                  />
                </g>
              )}
              {nextId === droplet.id && (
                <g
                  data-testid="archipelago-boat"
                  transform={`translate(${x - r - 20} ${y + 1})`}
                  stroke="rgb(var(--cov-ink))"
                  strokeLinejoin="round"
                >
                  <path
                    d="M0 6 h12 l-2 5 h-8 z"
                    fill="rgb(var(--cov-land))"
                    strokeWidth="1"
                  />
                  <path
                    d="M6 5 v-10 l5 8 z"
                    fill="rgb(var(--cov-shallow))"
                    strokeWidth="1"
                  />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {more > 0 && (
        <span className="text-cov-ink absolute right-3 bottom-2 text-xs font-medium">
          +{more} more
        </span>
      )}
    </div>
  );
}
