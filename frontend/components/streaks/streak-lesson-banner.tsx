"use client";

import { ArrowRight, X } from "lucide-react";
import { useEffect, useState } from "react";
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

/** A soft amber glow behind the lit treasure; it swells once when the streak lights */
function TreasureGlow({ bloom }: { bloom: boolean }) {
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
 * when it `celebrate`s, a short moment of delight. Without it, or with
 * reduced motion, the card shows its final state at once. With `onClose`
 * it's the smaller pop-up, with a close button.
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
        // The toaster sets --width; on phones the pop-up spans the screen
        popup && "relative gap-4 p-4 pr-10 shadow-lg sm:w-[var(--width)]",
        animate && "animate-in fade-in duration-500 motion-reduce:animate-none",
      )}
    >
      {icon && (
        <div
          className={cn(
            "relative shrink-0",
            // An overshoot so the treasure pops. Set directly: an arbitrary ease
            // value is ambiguous (transition and animation both have one), so it makes no CSS.
            animate &&
              "animate-in zoom-in-50 fade-in duration-500 [animation-timing-function:cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none",
          )}
        >
          <TreasureGlow bloom={animate} />
          <StreakIcon icon={icon} size={popup ? 48 : 64} className="relative" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        {/* The count animates, so only the final text is read out */}
        <p
          aria-hidden="true"
          className={cn(
            "leading-none font-extrabold text-slate-900 dark:text-white",
            popup ? "text-2xl" : "text-3xl",
          )}
        >
          Day{" "}
          <span
            key={shown}
            className={cn(
              "inline-block",
              animate &&
                "animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none",
            )}
          >
            {shown}
          </span>
        </p>
        <p
          className={cn(
            "font-bold text-slate-900 dark:text-white",
            popup ? "mt-1.5 text-base" : "mt-2 text-lg",
          )}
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
          )}
        >
          {detail}
        </p>
        {progress && (
          <div className="mt-3">
            <div
              aria-hidden="true"
              className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"
            >
              <div
                className={cn(
                  "h-full rounded-full bg-amber-400",
                  animate &&
                    "transition-[width] duration-700 ease-out motion-reduce:transition-none",
                )}
                style={{
                  width: barReady
                    ? `${(progress.done / progress.span) * 100}%`
                    : "0%",
                }}
              />
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {progressText(progress)}
            </p>
          </div>
        )}
      </div>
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
