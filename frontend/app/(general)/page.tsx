import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ChartBackdrop } from "@/components/landing/chart-backdrop";
import { KeepIt } from "@/components/landing/keep-it";
import { HeroFilm } from "@/components/landing/hero-film";
import { MentorBand } from "@/components/landing/mentor-band";
import { OnTheChart } from "@/components/landing/on-the-chart";
import { StartSearch } from "@/components/landing/start-search";
import { getLandingShowcase } from "@/lib/landing-showcase";

// Strapi isn't reachable at build time; its reads are cached for 15 minutes.
export const dynamic = "force-dynamic";

// Signed-in users are redirected to /home by middleware.ts, so this only
// ever renders the anonymous view and needs no session.
export default async function HomeRoute() {
  const showcase = await getLandingShowcase();

  return (
    <>
      <section
        aria-labelledby="landing-heading"
        className="bg-sea relative isolate overflow-hidden"
      >
        <ChartBackdrop className="[mask-image:radial-gradient(ellipse_42%_30%_at_50%_18%,transparent_65%,black_100%)] max-sm:[mask-image:linear-gradient(to_bottom,transparent_0,transparent_480px,black_560px)]" />
        <div className="max-w-container relative mx-auto px-4 pt-6 pb-6 sm:px-6 sm:pt-8">
          <div className="mx-auto max-w-4xl text-center">
            <h1
              id="landing-heading"
              className="text-ink sm:text-display text-[2.5rem] leading-[2.875rem] font-extrabold tracking-[-0.035em] text-balance"
            >
              Short lessons that teach back.
            </h1>
            <p className="text-muted mx-auto mt-4 max-w-[40rem] text-base leading-relaxed text-pretty sm:text-lg">
              Bite-sized Khoury lessons with check-ins that explain every miss.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/explore"
                className="bg-accent text-on-accent hover:bg-accent-hover text-body inline-flex h-12 items-center gap-2 rounded-lg px-6 font-semibold shadow-xs transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Start exploring
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/auth/login"
                className="border-strong bg-raised text-ink hover:bg-subtle text-body inline-flex h-12 items-center rounded-lg border px-6 font-semibold shadow-xs transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Sign in
              </Link>
            </div>
          </div>
          <div className="mt-6">
            <HeroFilm />
          </div>
        </div>
      </section>
      <OnTheChart {...showcase} />
      <MentorBand />
      <KeepIt badge={showcase.badge} />
      <StartSearch />
    </>
  );
}
