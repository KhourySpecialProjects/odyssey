import { DropletBadge } from "@/components/badges/droplet-badge";
import { StreakGlow, StreakIcon } from "@/components/streaks/streak-icon";
import type { LandingShowcase } from "@/lib/landing-showcase";
import { STREAK_ICONS } from "@/lib/streaks";
import { cn } from "@/lib/utils";

/*
 * The streak as a voyage: from lg up the six treasures climb a dotted route,
 * each sitting on it, growing from one coin to the day-100 chest. Below lg
 * they sit in a flat grid. Classes are written out so Tailwind sees them.
 */
const LADDER = [
  { day: 1, px: 56, width: "w-10 lg:w-14", climb: "" },
  { day: 5, px: 64, width: "w-11 lg:w-16", climb: "lg:mb-[1.875rem]" },
  { day: 12, px: 76, width: "w-12 lg:w-[4.75rem]", climb: "lg:mb-[3.75rem]" },
  { day: 22, px: 88, width: "w-14 lg:w-[5.5rem]", climb: "lg:mb-[5.625rem]" },
  { day: 32, px: 104, width: "w-16 lg:w-[6.5rem]", climb: "lg:mb-[7.5rem]" },
  {
    day: 100,
    px: 120,
    width: "w-[4.5rem] lg:w-[7.5rem]",
    climb: "lg:mb-[9.375rem]",
  },
].map((step) => ({
  ...step,
  icon: STREAK_ICONS.find((s) => s.day === step.day)!,
}));

/*
 * The route in a 600 x 368 box matching the lg list (h-[23rem]): column i is
 * centred at x = 100i + 50, and its treasure's foot sits 84px (the label) plus
 * 30px per step above the bottom.
 */
const FEET = LADDER.map((_, i) => [100 * i + 50, 284 - 30 * i] as const);
const ROUTE = [
  `M0 298 C25 298 25 ${FEET[0][1]} ${FEET[0][0]} ${FEET[0][1]}`,
  ...FEET.slice(1).map(([x, y], i) => {
    const [px, py] = FEET[i];
    return `C${px + 50} ${py} ${x - 50} ${y} ${x} ${y}`;
  }),
  `C575 ${FEET[5][1]} 575 124 600 124`,
].join(" ");

/**
 * Badges and streaks: what finishing leaves you with. The badge sits by the
 * heading and the streak climbs beside it, so the section fits one screen.
 */
export function KeepIt({ badge }: Pick<LandingShowcase, "badge">) {
  return (
    <section aria-labelledby="keep-heading" className="bg-subtle/60 border-t">
      <div className="max-w-container mx-auto grid gap-10 px-6 py-10 sm:py-14 lg:grid-cols-12 lg:items-center lg:gap-14 lg:py-16">
        <div className="flex items-center gap-6 lg:col-span-4 lg:block">
          <div className="flex-1">
            <h2
              id="keep-heading"
              className="text-ink text-[1.75rem] leading-[2.125rem] font-extrabold tracking-[-0.03em] text-balance sm:text-[2.5rem] sm:leading-[2.875rem]"
            >
              Finish a droplet and it&rsquo;s yours.
            </h2>
            <p className="text-body text-muted mt-4">
              Every droplet has its own badge. Finish the last lesson and it
              lands on your Recap page.
            </p>
          </div>
          <DropletBadge
            title={badge?.title ?? "Your first droplet"}
            emblemSvg={badge?.emblemSvg}
            size="lg"
            shine
            className="w-24 shrink-0 sm:w-32 lg:mt-8 lg:w-44"
          />
        </div>

        <div className="lg:col-span-8">
          <h3 className="text-title-sm text-ink font-bold tracking-tight">
            A lesson a day lights your streak.
          </h3>
          <p className="text-body text-muted max-w-measure mt-2 max-sm:hidden">
            Your streak grows from one coin to a treasure chest, and the
            calendar remembers every day you showed up. Miss a day and you can
            sometimes revive it.
          </p>
          <ol
            aria-label="Streak icons along the way"
            className="relative mt-6 grid grid-cols-3 gap-x-4 gap-y-4 sm:grid-cols-6 lg:mt-2 lg:h-[23rem] lg:items-end lg:gap-y-0"
          >
            <li aria-hidden="true" className="contents">
              <svg
                className="absolute inset-0 hidden h-full w-full lg:block"
                viewBox="0 0 600 368"
                preserveAspectRatio="none"
                fill="none"
              >
                <path
                  d={ROUTE}
                  stroke="rgb(var(--sea-route))"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="0.5 9"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </li>
            {LADDER.map(({ icon, px, width, climb }, i) => (
              <li
                key={icon.day}
                className={cn(
                  "relative flex flex-col items-center text-center",
                  climb,
                )}
              >
                <span className="flex h-14 items-end justify-center lg:h-auto">
                  <span className="relative inline-flex">
                    {i === LADDER.length - 1 && <StreakGlow bloom={false} />}
                    <StreakIcon
                      icon={icon}
                      size={px}
                      className={cn("relative h-auto", width)}
                    />
                  </span>
                </span>
                <span className="mt-3 flex flex-col items-center lg:h-[4.5rem]">
                  <span className="text-label text-subtle font-semibold tabular-nums">
                    Day {icon.day}
                  </span>
                  <span className="text-meta text-fg mt-0.5 max-w-[9rem] font-medium text-balance">
                    {icon.name}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
