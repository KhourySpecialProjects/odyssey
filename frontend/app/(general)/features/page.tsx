import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { ReleaseChart } from "@/components/whats-new/release-chart";
import { cn } from "@/lib/utils";
import {
  AREAS,
  HIGHLIGHTS,
  OVERVIEW,
  RELEASE,
  type Highlight,
  type Shot,
} from "@/lib/whats-new";

export const metadata: Metadata = {
  title: "What's new in Odyssey V3",
  description: "Click an island to jump to that feature's section.",
};

const SHELL = "mx-auto w-full max-w-container px-4 md:px-8";

function Screenshot({ shot, priority }: { shot: Shot; priority?: boolean }) {
  return (
    <figure className="bg-surface overflow-hidden rounded-lg border shadow-md">
      {/* Already sized WebP: skip the image optimizer */}
      <Image
        src={shot.src}
        alt={shot.alt}
        width={shot.width}
        height={shot.height}
        priority={priority}
        unoptimized
        className="h-auto w-full"
      />
    </figure>
  );
}

function HighlightSection({ h, first }: { h: Highlight; first: boolean }) {
  return (
    <section
      id={h.id}
      aria-labelledby={`${h.id}-title`}
      className="scroll-mt-24 border-t py-14 md:py-20"
    >
      <div className="max-w-measure">
        <p className="text-meta text-muted">{h.audience}</p>
        <h2
          id={`${h.id}-title`}
          className="text-title-sm text-ink md:text-title mt-1 font-semibold tracking-tight"
        >
          {h.title}
        </h2>
        <p className="text-card text-muted mt-3">{h.lede}</p>
        {h.note && <p className="text-ui text-subtle mt-3">{h.note}</p>}
      </div>
      {h.parts.map((part, i) => (
        <div
          key={part.shot.src}
          className="mt-10 grid gap-8 lg:grid-cols-12 lg:gap-12"
        >
          <div className="lg:col-span-5">
            {part.title && (
              <h3 className="text-section text-ink font-semibold">
                {part.title}
              </h3>
            )}
            <ul
              className={cn(
                "text-body text-fg marker:text-subtle list-disc space-y-3 pl-5",
                part.title && "mt-4",
              )}
            >
              {part.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-7">
            <Screenshot shot={part.shot} priority={first && i === 0} />
          </div>
        </div>
      ))}
    </section>
  );
}

/** The release's why: the two problems V3 set out to solve, and a pillar for each. */
function Overview() {
  const titles = new Map(HIGHLIGHTS.map((h) => [h.id, h.title]));
  return (
    <section
      id="why-v3"
      aria-labelledby="why-v3-title"
      className="scroll-mt-24 border-t py-14 md:py-20"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="max-w-measure lg:col-span-5">
          <h2
            id="why-v3-title"
            className="text-title-sm text-ink md:text-title font-semibold tracking-tight"
          >
            {OVERVIEW.title}
          </h2>
          {OVERVIEW.paragraphs.map((p) => (
            <p key={p} className="text-card text-muted mt-4">
              {p}
            </p>
          ))}
        </div>
        <div className="grid gap-10 sm:grid-cols-2 lg:col-span-7">
          {OVERVIEW.pillars.map((pillar) => (
            <div key={pillar.title} className="border-accent border-t-2 pt-5">
              <h3 className="text-section text-ink font-semibold">
                {pillar.title}
              </h3>
              <p className="text-body text-fg mt-3">{pillar.body}</p>
              <ul className="text-ui mt-4 space-y-1">
                {pillar.sections.map((id) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="text-accent-text focus-visible:outline-focus rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      {titles.get(id)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function WhatsNewPage() {
  return (
    <div className="bg-canvas flex-grow">
      <header className={`${SHELL} pt-10 pb-6 md:pt-16 md:pb-10`}>
        <p className="text-ui text-muted">
          Version {RELEASE.version}, released {RELEASE.released}
        </p>
        <h1 className="text-ink md:text-display mt-2 text-4xl leading-tight font-semibold tracking-tight">
          What&apos;s new in Odyssey V3
        </h1>
        <p className="text-card text-muted max-w-measure md:text-section mt-4">
          Click an island to jump to that feature&apos;s section.
        </p>
        <div className="mt-10">
          <ReleaseChart highlights={HIGHLIGHTS} />
        </div>
      </header>

      <div className={SHELL}>
        <Overview />
        {HIGHLIGHTS.map((h, i) => (
          <HighlightSection key={h.id} h={h} first={i === 0} />
        ))}

        <section
          id="everything-else"
          aria-labelledby="everything-else-title"
          className="scroll-mt-24 border-t py-14 md:py-20"
        >
          <div className="max-w-measure">
            <h2
              id="everything-else-title"
              className="text-title-sm text-ink md:text-title font-semibold tracking-tight"
            >
              Everything else in V3
            </h2>
            <p className="text-card text-muted mt-3">
              Other features and fixes, grouped by where you&apos;ll find them.
            </p>
          </div>
          <div className="mt-10 gap-x-12 md:columns-2 lg:columns-3">
            {AREAS.map((area) => (
              <div key={area.title} className="mb-10 break-inside-avoid">
                <h3 className="text-card text-ink font-semibold">
                  {area.title}
                </h3>
                <ul className="text-ui text-muted marker:text-subtle mt-3 list-disc space-y-2 pl-5">
                  {area.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t py-14 md:py-20">
          <h2 className="text-section text-ink font-semibold">
            See it for yourself
          </h2>
          <p className="text-body text-muted max-w-measure mt-2">
            Browse droplets, playlists and voyages on Explore.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/explore" className={buttonVariants()}>
              Browse Explore
            </Link>
            <Link
              href="/about"
              className={buttonVariants({ variant: "outline" })}
            >
              About Odyssey
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
