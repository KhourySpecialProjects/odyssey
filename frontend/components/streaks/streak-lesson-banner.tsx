"use client";

import { ArrowRight, Gift, Sparkle, X } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { toast } from "sonner";
import { getMyStreak } from "@/lib/requests/streaks";
import {
  iconsFor,
  litMessage,
  pendingMessage,
  progressText,
  progressToNext,
} from "@/lib/streak-messages";
import { STREAK_ICONS, type Streak } from "@/lib/streaks";
import { cn } from "@/lib/utils";
import { useStreakStore } from "@/stores/streak-store";
import { StreakIcon } from "./streak-icon";

const card =
  "flex w-full max-w-xl items-center gap-5 rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_8px_30px_rgba(16,24,40,0.08)] dark:border-slate-700 dark:bg-slate-900";

/** How long the lit card stays up when it pops up over the page */
const STREAK_POPUP_MS = 6000;

const gradientText =
  "bg-gradient-to-r from-orange-600 to-rose-600 bg-clip-text text-transparent dark:from-amber-300 dark:to-orange-400";

/** An animation delay, only while the card celebrates */
const delayed = (ms: number, on: boolean): CSSProperties | undefined =>
  on ? { animationDelay: `${ms}ms` } : undefined;

/** The eight sparkles: which way each flies, and when it leaves */
const SPARKLES = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle), delay: 150 + (i % 3) * 60 };
});

/**
 * Behind the lit treasure: a soft amber glow it keeps and, when it
 * `bursts`, two rings and eight sparkles flying `reach` px out, once.
 */
function TreasureBurst({ bursts, reach }: { bursts: boolean; reach: number }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "absolute -inset-3 rounded-full bg-amber-300 opacity-60 blur-xl dark:bg-amber-500",
          bursts && "animate-glow-bloom motion-reduce:animate-none",
        )}
      />
      {bursts && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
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
      )}
    </>
  );
}

/** True when the learner asked for less motion (false where matchMedia is missing, as in jsdom) */
function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** The day count ticking up from `from` to `to`, once the treasure has popped in */
function useDayCount(from: number, to: number) {
  const [shown, setShown] = useState(from);
  useEffect(() => {
    if (shown === to) return;
    const timer = setTimeout(() => setShown(to), 450);
    return () => clearTimeout(timer);
  }, [shown, to]);
  return shown;
}

/** True one frame after mounting, so a bar can grow from empty (or at once when `now`) */
function useAfterMount(now: boolean) {
  const [ready, setReady] = useState(now);
  useEffect(() => {
    if (ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  return ready;
}

/**
 * Today's streak is lit: only the current treasure, a big day count and,
 * when it `celebrate`s, about two seconds of delight that play once: the
 * treasure pops in with a burst, the day rolls up with a "+1", the text
 * follows, the bar fills toward the next treasure and a shine crosses the
 * card. Without it, or with reduced motion, the card shows its final state
 * at once. With `onClose` it's the smaller pop-up, with a close button.
 */
function LitCard({
  current,
  celebrate,
  onClose,
}: {
  current: number;
  celebrate: boolean;
  onClose?: () => void;
}) {
  const popup = onClose !== undefined;
  const { icon } = iconsFor(current);
  const { title, detail } = litMessage(current);
  const progress = progressToNext(current);
  const [animate] = useState(() => celebrate && !prefersReducedMotion());
  // Day 1 has no yesterday to count up from
  const shown = useDayCount(
    animate && current > 1 ? current - 1 : current,
    current,
  );
  const barReady = useAfterMount(!animate);

  return (
    <div
      className={cn(
        card,
        "relative border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:border-amber-400/30 dark:from-amber-400/10 dark:via-slate-900 dark:to-orange-500/10",
        // The toaster sets --width; on phones the pop-up spans the screen
        popup && "gap-4 p-4 pr-10 shadow-lg sm:w-[var(--width)]",
        animate &&
          "animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none",
      )}
    >
      {icon && (
        <div className="relative shrink-0">
          <TreasureBurst bursts={animate} reach={popup ? 36 : 48} />
          <div
            className={cn(
              "relative",
              animate && "animate-treasure-pop motion-reduce:animate-none",
            )}
          >
            <StreakIcon icon={icon} size={popup ? 48 : 64} />
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        {/* The count animates, so only the final text is read out */}
        <p
          aria-hidden="true"
          className={cn(
            "relative leading-none font-black tracking-tight",
            popup ? "text-3xl" : "text-4xl",
          )}
        >
          <span className={gradientText}>Day </span>
          <span
            key={shown}
            className={cn(
              "inline-block",
              gradientText,
              animate && "animate-number-roll motion-reduce:animate-none",
            )}
          >
            {shown}
          </span>
          {animate && (
            <span
              className="animate-float-up absolute -top-2 ml-1.5 text-base font-extrabold text-orange-600 dark:text-amber-300"
              style={{ animationDelay: "450ms" }}
            >
              +1
            </span>
          )}
        </p>
        <p
          className={cn(
            "font-extrabold text-slate-900 dark:text-white",
            popup ? "mt-2 text-base" : "mt-2.5 text-lg",
            animate &&
              "animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300 motion-reduce:animate-none",
          )}
          style={delayed(250, animate)}
        >
          {!title.startsWith("Day ") && (
            <span className="sr-only">Day {current}. </span>
          )}
          {title}
        </p>
        <p
          className={cn(
            "mt-0.5 text-slate-600 dark:text-slate-400",
            popup && "text-sm",
            animate &&
              "animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300 motion-reduce:animate-none",
          )}
          style={delayed(350, animate)}
        >
          {detail}
        </p>
        {progress && (
          <div
            className={cn(
              "mt-3",
              animate &&
                "animate-in fade-in fill-mode-both duration-300 motion-reduce:animate-none",
            )}
            style={delayed(450, animate)}
          >
            {/* What the bar fills toward */}
            <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-200">
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {progressText(progress)}
            </p>
            <div
              aria-hidden="true"
              className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-amber-100 dark:bg-slate-700"
            >
              <div
                className={cn(
                  "relative h-full overflow-hidden rounded-full bg-gradient-to-r from-amber-400 to-orange-500",
                  animate &&
                    "transition-[width] delay-500 duration-700 ease-out motion-reduce:transition-none",
                )}
                style={{
                  width: barReady
                    ? `${(progress.done / progress.span) * 100}%`
                    : "0%",
                }}
              >
                {animate && (
                  <span
                    className="animate-shine absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                    style={{ animationDelay: "1300ms" }}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      {animate && (
        // One shine across the whole card, over everything but the close button
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
        >
          <span
            className="animate-shine absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-white/10"
            style={{ animationDelay: "400ms" }}
          />
        </span>
      )}
      {onClose && (
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-2 right-2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:outline-none dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white dark:focus-visible:ring-slate-300"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Before today is lit: what finishing a lesson unlocks, greyed treasure → the next one */
function PendingCard({
  streak,
  lessonCompleted,
}: {
  streak: Streak;
  lessonCompleted: boolean;
}) {
  const from = iconsFor(streak.current).icon;
  const to = iconsFor(streak.current + 1).icon ?? STREAK_ICONS[0];
  const { title, detail } = pendingMessage(streak, lessonCompleted);

  return (
    <div className={card}>
      <div className="flex shrink-0 items-center gap-2">
        {from && (
          <>
            <StreakIcon icon={from} size={44} unlit />
            <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
          </>
        )}
        <StreakIcon icon={to} size={56} />
      </div>
      <div className="min-w-0">
        <p className="text-lg font-bold text-slate-900 dark:text-white">
          {title}
        </p>
        <p className="mt-0.5 text-slate-600 dark:text-slate-400">{detail}</p>
      </div>
    </div>
  );
}

/**
 * Under a lesson's Previous / Next buttons (ODY-919). Until a lesson is
 * finished today it says what finishing one unlocks; then it celebrates
 * the day (ODY-950). `lessonCompleted` is this lesson, already finished.
 */
export function StreakLessonBanner({
  lessonCompleted,
}: {
  lessonCompleted: boolean;
}) {
  const streak = useStreakStore((s) => s.streak);
  // Celebrate only when today lights while this banner is on screen, not on
  // every lesson the learner opens after that
  const [sawUnlit, setSawUnlit] = useState(false);
  if (streak && !streak.litToday && !sawUnlit) setSawUnlit(true);
  if (!streak) return null;

  return (
    // One status region for both cards, so screen readers hear the change
    <div role="status" className="mb-12 flex justify-end">
      {streak.litToday ? (
        <LitCard current={streak.current} celebrate={sawUnlit} />
      ) : (
        <PendingCard streak={streak} lessonCompleted={lessonCompleted} />
      )}
    </div>
  );
}

/**
 * After a lesson's first view: fetches the streak if today wasn't lit yet,
 * so the pill and banner light at once. `announce` pops the lit card up in
 * the corner, for when the learner has moved on and the banner is off
 * screen. Never throws.
 */
export async function refreshStreakAfterLesson({
  announce,
}: {
  announce: boolean;
}) {
  const before = useStreakStore.getState().streak;
  if (!before || before.litToday) return;
  const result = await getMyStreak().catch(() => null);
  if (!result?.ok) return;
  useStreakStore.getState().setStreak(result.data);
  if (!announce || !result.data.litToday) return;
  const { current } = result.data;
  // The toaster gives it a timer, pause on hover and swipe to close; the
  // card is its own box, so the toaster's white background is dropped
  toast.custom(
    (id) => (
      <LitCard current={current} celebrate onClose={() => toast.dismiss(id)} />
    ),
    { duration: STREAK_POPUP_MS, className: "!bg-transparent !shadow-none" },
  );
}
