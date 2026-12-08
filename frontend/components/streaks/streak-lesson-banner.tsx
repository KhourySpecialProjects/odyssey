"use client";

import { ArrowRight, X } from "lucide-react";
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
import { StreakBurst, StreakGlow, StreakIcon } from "./streak-icon";

const card =
  "relative flex w-full max-w-xl items-center gap-5 rounded-2xl border border-slate-100 bg-white p-5 pr-10 shadow-[0_8px_30px_rgba(16,24,40,0.08)] dark:border-slate-700 dark:bg-slate-900";

/** How long the lit card stays up when it pops up over the page */
const STREAK_POPUP_MS = 6000;

type BannerCard = "pending" | "lit";

/** The learner's day (`Streak.today`) each card was last closed on, in this browser */
type ClosedOn = Partial<Record<BannerCard, string>>;

const CLOSED_KEY = "streak-banner-closed";

function loadClosedOn(): ClosedOn {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? "{}");
    return saved && typeof saved === "object" ? (saved as ClosedOn) : {};
  } catch {
    // No storage (the server, or blocked) or a broken value: nothing closed
    return {};
  }
}

function saveClosedOn(closedOn: ClosedOn) {
  try {
    localStorage.setItem(CLOSED_KEY, JSON.stringify(closedOn));
  } catch {
    // Storage is blocked: the card stays closed on this lesson only
  }
}

/** An animation delay, only while the card celebrates */
const delayed = (ms: number, on: boolean): CSSProperties | undefined =>
  on ? { animationDelay: `${ms}ms` } : undefined;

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

/** The × in a card's top-right corner */
function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClick}
      className="absolute top-2 right-2 rounded-md p-1 text-slate-500 hover:bg-slate-900/5 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:outline-none dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-slate-300"
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/**
 * Today's streak is lit: only the current treasure, a big day count and,
 * when it `celebrate`s, about two seconds of delight that play once: the
 * treasure pops in with a burst, the day rolls up with a "+1", the text
 * follows, the bar fills toward the next treasure and a shine crosses the
 * card. Without it, or with reduced motion, the card shows its final state
 * at once. A `popup` is the smaller one in the corner.
 */
function LitCard({
  current,
  celebrate,
  onClose,
  popup = false,
}: {
  current: number;
  celebrate: boolean;
  onClose: () => void;
  popup?: boolean;
}) {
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
        "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:border-amber-400/30 dark:from-amber-400/10 dark:via-slate-900 dark:to-orange-500/10",
        // The toaster sets --width; on phones the pop-up spans the screen
        popup && "gap-4 p-4 pr-10 shadow-lg sm:w-[var(--width)]",
        animate &&
          "animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none",
      )}
    >
      {icon && (
        <div className="relative shrink-0">
          <StreakGlow bloom={animate} />
          {animate && <StreakBurst reach={popup ? 36 : 48} />}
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
            "text-brand dark:text-brand-300 relative leading-none font-black tracking-tight",
            popup ? "text-3xl" : "text-4xl",
          )}
        >
          Day{" "}
          <span
            key={shown}
            className={cn(
              "inline-block",
              animate && "animate-number-roll motion-reduce:animate-none",
            )}
          >
            {shown}
          </span>
          {animate && (
            <span
              className="animate-float-up text-brand-500 dark:text-brand-300 absolute -top-2 ml-1.5 text-base font-extrabold"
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
            {/* The treasure the bar fills toward */}
            <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-200">
              <StreakIcon icon={progress.next} size={20} />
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
      <CloseButton onClick={onClose} />
    </div>
  );
}

/** Before today is lit: what finishing a lesson unlocks, greyed treasure → the next one */
function PendingCard({
  streak,
  lessonCompleted,
  onClose,
}: {
  streak: Streak;
  lessonCompleted: boolean;
  onClose: () => void;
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
      <CloseButton onClick={onClose} />
    </div>
  );
}

/**
 * Under a lesson's Previous / Next buttons (ODY-919). Until a lesson is
 * finished today it says what finishing one unlocks; then it celebrates
 * the day (ODY-950). `lessonCompleted` is this lesson, already finished.
 * Either card's × hides that card on every lesson until the learner's next
 * day, in this browser.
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
  // Read while mounting, so the next lesson doesn't flash a closed card. The
  // server and hydration render nothing either way: the store has no streak
  // until the header's effect fills it. A closed "before" card doesn't hide
  // the celebration once today lights.
  const [closedOn, setClosedOn] = useState<ClosedOn>(loadClosedOn);
  if (streak && !streak.litToday && !sawUnlit) setSawUnlit(true);
  if (!streak) return null;
  const showing: BannerCard = streak.litToday ? "lit" : "pending";
  const close = () => {
    const next = { ...closedOn, [showing]: streak.today };
    saveClosedOn(next);
    setClosedOn(next);
  };

  return (
    // One live region for both cards, so screen readers hear the change.
    // aria-live, not role="status": the footer counts [role="status"] as answered quizzes
    <div aria-live="polite" aria-atomic className="mb-12 flex justify-end">
      {closedOn[showing] === streak.today ? null : streak.litToday ? (
        <LitCard
          current={streak.current}
          celebrate={sawUnlit}
          onClose={close}
        />
      ) : (
        <PendingCard
          streak={streak}
          lessonCompleted={lessonCompleted}
          onClose={close}
        />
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
      <LitCard
        current={current}
        celebrate
        popup
        onClose={() => toast.dismiss(id)}
      />
    ),
    { duration: STREAK_POPUP_MS, className: "!bg-transparent !shadow-none" },
  );
}
