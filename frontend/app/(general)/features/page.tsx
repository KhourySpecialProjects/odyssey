import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { ReleaseChart } from "@/components/whats-new/release-chart";
import { cn } from "@/lib/utils";
import {
  AREAS,
  HIGHLIGHTS,
  RELEASE,
  type Highlight,
  type Shot,
} from "@/lib/whats-new";

export const metadata: Metadata = {
  title: "What's new in Odyssey V3",
  description:
    "Everything new in Odyssey V3: Review with a Scorecard and pre-publish checks, AI Mentor, a new Home and Explore, notes and highlights, streaks and badges.",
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
          Everything we&apos;ve shipped since October, starting with the five
          biggest changes. Pick an island to jump to it.
        </p>
        <div className="mt-10">
          <ReleaseChart highlights={HIGHLIGHTS} />
        </div>
      </header>

      <div className={SHELL}>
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
              Smaller features and fixes, grouped by where you&apos;ll find
              them.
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
