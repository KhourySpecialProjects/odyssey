"use client";

import { memo } from "react";
import { Layers, Search } from "lucide-react";
import { DropletBadge } from "@/components/badges/droplet-badge";
import { Archipelago, type ChainStop } from "@/components/explore/archipelago";
import { SAIL_PATHS, CoverArt } from "@/components/explore/cover-art";
import { StreakGlow } from "@/components/streaks/streak-icon";
import { cn } from "@/lib/utils";
import { ChartBackdrop } from "./chart-backdrop";
import { FADE, QUERY, show, type Frame } from "./hero-timeline";

type SceneProps = { frame: Frame };

/** Redraw a scene only when a field it shows changes: the film steps often. */
const redrawOn =
  (...keys: (keyof Frame)[]) =>
  (a: SceneProps, b: SceneProps) =>
    keys.every((k) => a.frame[k] === b.frame[k]);

/* The covers and charts never change once drawn */
const Cover = memo(CoverArt);
const Chart = memo(Archipelago);

/** The film's opening: the Odyssey boat on the chart, which sails off into the product. */
function Logo({ frame: f }: SceneProps) {
  return (
    <div className="bg-sea relative isolate flex h-full flex-col items-center justify-center overflow-hidden px-6 py-16">
      {/* Clear water around the boat and the name, so no wave shows through as they fade */}
      <ChartBackdrop className="[mask-image:radial-gradient(ellipse_34%_38%_at_50%_50%,transparent_70%,black_100%)]" />
      <div
        className={cn(
          f.sailing &&
            "translate-x-[45vw] opacity-0 transition-[transform,opacity] duration-700 ease-in",
        )}
      >
        <svg
          viewBox="34 20 156 156"
          className="animate-sail text-accent h-28 w-28 motion-reduce:animate-none sm:h-36 sm:w-36"
          fill="currentColor"
        >
          {SAIL_PATHS.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
        <svg viewBox="0 0 120 14" className="mx-auto -mt-2 w-32 sm:w-40">
          <path
            d="M2 7c10-6 18 6 28 0s18 6 28 0 18 6 28 0 18 6 28 0"
            fill="none"
            stroke="rgb(var(--sea-route))"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p
        className={cn(
          "text-ink mt-6 text-[2.75rem] leading-none font-extrabold tracking-[-0.02em] sm:text-[3.75rem]",
          f.sailing && "opacity-0 transition-opacity duration-700",
        )}
      >
        ODYSSEY
      </p>
      <p
        className={cn(
          "text-ui text-muted mt-3 font-semibold",
          f.sailing && "opacity-0 transition-opacity duration-700",
        )}
      >
        A Khoury College Learning Platform
      </p>
    </div>
  );
}

/* One per focus area, so the results show the range of cover colours */
const CARDS = [
  {
    title: "Joining Tables with SQL",
    slug: "joining-tables-with-sql",
    tone: "cov-technical-knowledge",
    focusArea: "technical",
    type: "Knowledge",
    meta: "4 lessons · Beginner",
  },
  {
    title: "Telling Stories with Data",
    slug: "telling-stories-with-data",
    tone: "cov-professional-skill",
    focusArea: "professional",
    type: "Skill",
    meta: "3 lessons · Beginner",
  },
  {
    title: "Your Data, Your Privacy",
    slug: "your-data-your-privacy",
    tone: "cov-personal-knowledge",
    focusArea: "personal",
    type: "Knowledge",
    meta: "2 lessons · Beginner",
  },
];

/** Find a droplet: the cursor searches Explore and opens the first result. */
function Explore({ frame: f }: SceneProps) {
  const focused = f.query !== "" || (f.cursor === "search" && f.click);
  const results = f.query === QUERY;

  return (
    <div className="bg-canvas flex h-full flex-col">
      <div className="bg-raised flex items-center gap-4 border-b px-4 py-3 sm:px-6">
        <p className="text-ui text-fg font-semibold">Explore</p>
        <div
          data-cursor-target="search"
          className={cn(
            "bg-raised text-ui ml-auto flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border px-3 transition-[border-color,box-shadow] duration-200",
            focused && "border-accent ring-accent/25 ring-2",
          )}
        >
          <Search className="text-muted h-4 w-4 shrink-0" />
          <span
            data-testid="film-query"
            className={f.query ? "text-fg" : "text-subtle"}
          >
            {f.query || "Search droplets"}
          </span>
          {focused && (
            <span className="text-fg -ml-1.5 h-4 w-px animate-pulse bg-current motion-reduce:animate-none" />
          )}
        </div>
      </div>
      <div className="grid flex-1 content-center gap-5 p-5 sm:grid-cols-3 sm:p-8">
        {CARDS.map((c, i) => (
          <div
            key={c.slug}
            data-cursor-target={i === 0 ? "card-0" : undefined}
            style={{ ...show(results), transitionDelay: `${i * 120}ms` }}
            className={cn(
              FADE,
              "bg-raised overflow-hidden rounded-lg border",
              !results && "translate-y-2",
              i === 2 && "max-sm:hidden",
              i === 0 &&
                f.hover === "card-0" &&
                "border-accent -translate-y-1 shadow-md",
            )}
          >
            <div
              className={cn(c.tone, "bg-cov-sea relative h-[104px] border-b")}
            >
              <Cover slug={c.slug} focusArea={c.focusArea} />
            </div>
            <div className="p-4">
              <p className="text-label text-muted font-semibold">{c.type}</p>
              <p className="text-card text-ink mt-1 font-semibold">{c.title}</p>
              <p className="text-meta text-muted mt-1">{c.meta}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Finishing the droplet: its badge lands. */
function Badge({ frame: f }: SceneProps) {
  const on = f.scene === "badge";
  return (
    <div className="bg-sea relative isolate flex h-full flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      <ChartBackdrop compass={false} />
      <div
        className={cn(
          "relative transition-[transform,opacity] duration-500 ease-out",
          on ? "scale-100 opacity-100" : "scale-75 opacity-0",
        )}
      >
        {on && <StreakGlow bloom />}
        <DropletBadge
          title="Joining Tables with SQL"
          size="lg"
          shine
          className="relative w-44 sm:w-56"
        />
      </div>
      <p className="text-title-sm text-ink relative mt-6 font-bold tracking-tight">
        Droplet complete
      </p>
      <p className="text-ui text-muted relative mt-1">
        Its badge is on your Recap page, and your streak is lit for today.
      </p>
    </div>
  );
}

/* Four droplets in four different cover colours */
const ISLANDS = [
  { toneClass: "cov-technical-knowledge", focusArea: "technical" },
  { toneClass: "cov-professional-knowledge", focusArea: "professional" },
  { toneClass: "cov-personal-skill", focusArea: "personal" },
  { toneClass: "cov-technical-skill", focusArea: "technical" },
];
const stopsAt = (reached: number): ChainStop[] =>
  ISLANDS.map((island, i) => ({ key: i, ...island, done: i < reached }));
const STOPS: Record<number, ChainStop[]> = { 1: stopsAt(1), 2: stopsAt(2) };

/** A voyage: droplets as islands on a route, and the boat sails on. */
function Voyage({ frame: f }: SceneProps) {
  return (
    <div className="bg-canvas flex h-full flex-col">
      <div className="bg-raised flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3 sm:px-6">
        <Layers className="text-muted h-4 w-4" />
        <p className="text-ui text-fg font-semibold">Your First Data Project</p>
        <p className="text-meta text-muted">Voyage · 4 droplets</p>
        <p
          data-testid="film-voyage-progress"
          className="text-meta text-fg ml-auto font-semibold tabular-nums"
        >
          {f.reached} of 4 done
        </p>
      </div>
      {/* The whole chart at its own shape, on its sea. One chart per step,
          crossfaded, so the boat glides rather than jumps. */}
      <div className="cov-technical-knowledge bg-cov-sea flex flex-1 items-center">
        <div className="relative aspect-[2/1] w-full sm:aspect-[320/112]">
          {[1, 2].map((reached) => (
            <div
              key={reached}
              style={show(f.reached === reached)}
              className="absolute inset-0 transition-[opacity,visibility] duration-700"
            >
              <Chart
                slug="your-first-data-project"
                stops={STOPS[reached]}
                toneClass="cov-technical-knowledge"
                started
                className="absolute inset-0 m-0 h-full rounded-none border-b-0"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const LogoScene = memo(Logo, redrawOn("sailing"));
export const ExploreScene = memo(
  Explore,
  redrawOn("query", "cursor", "click", "hover"),
);
export const BadgeScene = memo(Badge, redrawOn("scene"));
export const VoyageScene = memo(Voyage, redrawOn("reached"));
