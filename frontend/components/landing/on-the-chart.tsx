import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { Archipelago, type ChainStop } from "@/components/explore/archipelago";
import { DropletContentCard } from "@/components/explore/content-card";
import { cardToneClass, DEFAULT_TONE_CLASS } from "@/lib/card-tone";
import type { LandingShowcase } from "@/lib/landing-showcase";
import { cn } from "@/lib/utils";

const FOCUS = ["technical", "professional", "personal"] as const;
const TYPES = ["knowledge", "skill"] as const;

// Written out so Tailwind sees each class (see lib/card-tone.ts).
const TONE: Record<string, string> = {
  "technical-knowledge": "cov-technical-knowledge",
  "technical-skill": "cov-technical-skill",
  "professional-knowledge": "cov-professional-knowledge",
  "professional-skill": "cov-professional-skill",
  "personal-knowledge": "cov-personal-knowledge",
  "personal-skill": "cov-personal-skill",
};

/** The six cover colours, as a key: focus area by row, type by column. */
function ToneKey() {
  return (
    <table className="text-meta text-muted border-separate border-spacing-x-2 border-spacing-y-1.5">
      <caption className="sr-only">
        Cover colours by focus area and type
      </caption>
      <thead>
        <tr>
          <td />
          {TYPES.map((t) => (
            <th
              key={t}
              scope="col"
              className="text-label px-1 text-left font-semibold capitalize"
            >
              {t}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {FOCUS.map((f) => (
          <tr key={f}>
            <th scope="row" className="pr-2 text-left font-medium capitalize">
              {f}
            </th>
            {TYPES.map((t) => (
              <td key={t} className={TONE[`${f}-${t}`]}>
                <span className="bg-cov-sea border-cov-shallow relative flex h-8 w-14 items-center justify-center rounded-md border">
                  <span className="bg-cov-land ring-cov-shallow h-3.5 w-6 rounded-full ring-2" />
                  <span className="sr-only">{`${f} ${t}`}</span>
                </span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type ShowcasePlaylist = NonNullable<LandingShowcase["playlist"]>;

/**
 * A real playlist drawn as one large sea chart: its droplets as islands on a
 * route, with the boat a learner sails partway along. The label is a chart's
 * cartouche, and the playlist's link.
 */
function VoyageChart({
  playlist,
  emblemUrls,
}: {
  playlist: ShowcasePlaylist;
  emblemUrls: Record<number, string>;
}) {
  const droplets = playlist.droplets ?? [];
  const lessons = droplets.reduce((n, d) => n + (d.lessons?.length ?? 0), 0);
  const meta = [
    `${droplets.length} droplets`,
    lessons > 0 && `${lessons} ${lessons === 1 ? "lesson" : "lessons"}`,
  ]
    .filter(Boolean)
    .join(" · ");
  // Built here, not with dropletStops: that lives in a client module. The
  // first island is done, so the route and boat show how a voyage marks
  // where you are.
  const stops: ChainStop[] = droplets.map((d, i) => ({
    key: d.id,
    toneClass: cardToneClass(d),
    focusArea: d.focusArea,
    emblemUrl: emblemUrls[d.id],
    done: i === 0,
  }));

  return (
    <figure className="overflow-hidden rounded-2xl border shadow-md">
      <Archipelago
        slug={playlist.slug}
        stops={stops}
        toneClass={stops[0]?.toneClass ?? DEFAULT_TONE_CLASS}
        started
        className="m-0 aspect-[2/1] h-auto rounded-none border-b-0 sm:aspect-[320/112]"
      />
      <figcaption className="bg-raised text-meta text-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t px-4 py-3">
        <Layers aria-hidden="true" size={14} />
        <Link
          href={`/p/${playlist.slug}`}
          className="text-ui text-ink font-semibold underline-offset-4 hover:underline"
        >
          {playlist.name}
        </Link>
        <span>{meta}. The boat marks where you are.</span>
      </figcaption>
    </figure>
  );
}

/**
 * Real published droplets and a playlist, beside what droplets, playlists and
 * voyages are: the playlist as a sea chart, two droplets in their Explore
 * cards under it. Sized to fit one laptop screen; on a phone the cards and
 * the colour key give way to the chart. With no content the copy stands alone.
 */
export function OnTheChart({
  droplets,
  playlist,
  emblemUrls,
}: LandingShowcase) {
  const hasArt = droplets.length > 0 || playlist;
  return (
    <section aria-labelledby="chart-heading" className="bg-canvas">
      <div
        className={cn(
          "max-w-container mx-auto grid gap-8 px-6 py-10 sm:py-14 lg:py-12",
          hasArt && "lg:grid-cols-12 lg:items-center lg:gap-14",
        )}
      >
        <div className={cn(hasArt && "lg:col-span-5")}>
          <h2
            id="chart-heading"
            className="text-ink text-[1.75rem] leading-[2.125rem] font-extrabold tracking-[-0.03em] text-balance sm:text-[2.5rem] sm:leading-[2.875rem]"
          >
            Find a droplet, or follow a voyage.
          </h2>
          <div className="text-body text-muted mt-4 max-w-[34rem] space-y-4">
            <p>
              A droplet is a few short lessons on one thing, made at Khoury and
              reviewed before it goes live. Its cover is a small sea chart,
              coloured by what it teaches.
            </p>
            <p className="max-sm:hidden">
              Playlists and voyages chain droplets into islands on a route, and
              mark where you are as you sail through them.
            </p>
          </div>
          <div className="mt-6 max-sm:hidden">
            <ToneKey />
          </div>
          <Link
            href="/explore"
            className="text-accent-text hover:text-accent-text-hover text-body mt-6 inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
          >
            Browse every droplet in Explore
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {hasArt && (
          <div className="space-y-5 lg:col-span-7">
            {playlist && (
              <VoyageChart playlist={playlist} emblemUrls={emblemUrls} />
            )}
            {droplets.length > 0 && (
              <div className="grid gap-5 max-sm:hidden sm:grid-cols-2">
                {droplets.slice(0, 2).map((d) => (
                  <DropletContentCard
                    key={d.id}
                    droplet={d}
                    emblemUrl={emblemUrls[d.id]}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
