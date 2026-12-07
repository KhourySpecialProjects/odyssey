import { Sparkle } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";
import { streakIconSrc, type StreakIconInfo } from "@/lib/streaks";
import { cn } from "@/lib/utils";

/**
 * One of the 24 streak icons (the Streak Hoard spec). Each is a cached SVG
 * file rather than inline markup: the larger ones are 20–37 KB, too much to
 * repeat in every page's HTML. Next to a visible number it's decorative;
 * on its own, pass a `label` (see streakLabel).
 */
export function StreakIcon({
  icon,
  size,
  unlit = false,
  label,
  className,
}: {
  icon: StreakIconInfo;
  size: number;
  /** Grey and faded: no lesson finished today yet */
  unlit?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <Image
      src={streakIconSrc(icon)}
      alt={label ?? ""}
      width={size}
      height={size}
      unoptimized
      className={cn(
        "shrink-0 transition-[filter,opacity] duration-700 motion-reduce:transition-none",
        unlit && "opacity-50 grayscale",
        className,
      )}
    />
  );
}

/**
 * A soft amber glow behind a lit treasure, inside a `relative` box. It
 * swells once when it `bloom`s (ODY-950).
 */
export function StreakGlow({ bloom }: { bloom: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute -inset-3 rounded-full bg-amber-300 opacity-60 blur-xl dark:bg-amber-500",
        bloom && "animate-glow-bloom motion-reduce:animate-none",
      )}
    />
  );
}

/** The eight sparkles: which way each flies, and when it leaves */
const SPARKLES = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle), delay: 150 + (i % 3) * 60 };
});

/**
 * Two rings and eight sparkles bursting `reach` px out of a treasure, once,
 * as today's streak lights (ODY-950). Render it only then, inside a
 * `relative` box the treasure's size; reduced motion hides it.
 */
export function StreakBurst({ reach }: { reach: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 motion-reduce:hidden"
    >
      {[100, 250].map((delay) => (
        <span
          key={delay}
          className="animate-ring-burst absolute inset-0 rounded-full border-2 border-amber-400 dark:border-amber-300"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
      {SPARKLES.map(({ x, y, delay }, i) => (
        <Sparkle
          key={i}
          className={cn(
            "animate-sparkle-burst absolute top-1/2 left-1/2 -mt-1.5 -ml-1.5 h-3 w-3 fill-current",
            i % 2 ? "text-orange-400" : "text-amber-400",
          )}
          style={
            {
              "--sparkle-x": `${x * reach}px`,
              "--sparkle-y": `${y * reach}px`,
              animationDelay: `${delay}ms`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
