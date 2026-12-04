import type { EarnedBadge } from "@/lib/badges/earned";
import { cn } from "@/lib/utils";
import { DropletBadge } from "./droplet-badge";

/**
 * "You earned the <title> badge" on the Recap page (ODY-990). With `reveal`
 * (the visit that plays the confetti), the badge zooms in once; never when the
 * student prefers reduced motion. Screen readers hear the sentence only: the
 * badge image beside it says the same thing.
 */
export function RecapBadge({
  badge,
  reveal = false,
}: {
  badge: EarnedBadge;
  reveal?: boolean;
}) {
  return (
    <section className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
      <div
        aria-hidden="true"
        data-testid="recap-badge-art"
        className={cn(
          "shrink-0",
          reveal &&
            "animate-in fade-in-0 zoom-in-50 duration-700 ease-out motion-reduce:animate-none",
        )}
      >
        <DropletBadge
          title={badge.title}
          emblemSvg={badge.emblemSvg}
          size="lg"
        />
      </div>
      <p className="text-center text-2xl font-bold text-slate-900 sm:text-left dark:text-white">
        You earned the {badge.title} badge
      </p>
    </section>
  );
}
