import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { ChartBackdrop } from "./chart-backdrop";

/** The close: a working Explore search, and the way in for faculty. */
export function StartSearch() {
  return (
    <section
      aria-labelledby="close-heading"
      className="bg-sea relative isolate overflow-hidden border-t"
    >
      <ChartBackdrop compass={false} />
      <div className="relative mx-auto max-w-2xl px-6 py-20 text-center lg:py-28">
        <h2
          id="close-heading"
          className="text-ink text-[2rem] leading-[2.375rem] font-extrabold tracking-[-0.03em] text-balance sm:text-[2.75rem] sm:leading-[3.125rem]"
        >
          Start with one droplet.
        </h2>
        <p className="text-body text-muted mx-auto mt-3 max-w-md text-pretty">
          Browse without signing in. Sign in to start lessons and keep your
          place, your streak and your badges.
        </p>
        <form
          action="/explore"
          method="get"
          role="search"
          className="mt-8 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="landing-search" className="sr-only">
            Search droplets
          </label>
          <span className="relative flex-1">
            <Search
              className="text-subtle pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="landing-search"
              name="q"
              type="search"
              placeholder="Search droplets by topic or skill"
              className="border-input bg-raised text-body text-fg placeholder:text-subtle focus:border-accent focus:ring-focus h-12 w-full rounded-xl border pr-4 pl-12 shadow-md focus:ring-2"
            />
          </span>
          <button
            type="submit"
            className="bg-accent text-on-accent hover:bg-accent-hover text-body h-12 rounded-xl px-6 font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Search
          </button>
        </form>
        <Link
          href="/explore"
          className="text-accent-text hover:text-accent-text-hover text-body mt-5 inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
        >
          Or start exploring every droplet
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <p className="text-ui text-muted mt-8">
          Teach at Khoury?{" "}
          <Link
            href="/request-access"
            className="text-accent-text hover:text-accent-text-hover font-semibold underline underline-offset-4"
          >
            Request access to create droplets
          </Link>
        </p>
      </div>
    </section>
  );
}
