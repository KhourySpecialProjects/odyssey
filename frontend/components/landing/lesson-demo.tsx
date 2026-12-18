import { memo, type ReactNode } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { StreakBurst, StreakIcon } from "@/components/streaks/streak-icon";
import { STREAK_ICONS } from "@/lib/streaks";
import { cn } from "@/lib/utils";
import {
  FADE,
  RIGHT,
  show,
  WRONG,
  type Frame,
  type OptionId,
} from "./hero-timeline";

const OPTIONS: {
  id: OptionId;
  text: string;
  right: boolean;
  feedback: string;
}[] = [
  {
    id: "every-student",
    text: "Every student, with NULL where there's no course",
    right: false,
    feedback:
      "That's what a LEFT JOIN returns. An inner join drops a student who has no matching enrollment.",
  },
  {
    id: "enrolled",
    text: "Only students with at least one enrollment",
    right: true,
    feedback: "A row comes back only when a student matches an enrollment.",
  },
  {
    id: "every-enrollment",
    text: "Every enrollment, even for a deleted student",
    right: false,
    feedback:
      "An enrollment with no matching student has no match either, so it drops out too.",
  },
];

const wrong = OPTIONS.find((o) => o.id === WRONG)!;
const right = OPTIONS.find((o) => o.id === RIGHT)!;

/** Chat bubbles ease up into place, a touch slower than the rest. */
const RISE =
  "transition-[opacity,visibility,transform] duration-500 ease-out motion-reduce:transition-none";

function Bubble({
  from,
  shown,
  className,
  children,
}: {
  from: "you" | "mentor";
  shown: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={show(shown)}
      className={cn(
        RISE,
        "rounded-xl border px-3.5 py-2.5 leading-relaxed",
        !shown && "translate-y-2",
        className,
        from === "you"
          ? "border-accent bg-accent text-on-accent ml-8"
          : "border-mentor-line text-fg bg-raised mr-2",
      )}
    >
      {children}
    </div>
  );
}

function DemoStreak({ lit }: { lit: boolean }) {
  const count = lit ? 4 : 3;
  return (
    <span
      className={cn(
        "relative inline-flex h-8 items-center gap-1 rounded-full border pr-2.5 pl-1 text-sm font-semibold tabular-nums transition-colors",
        lit
          ? "animate-pill-pop border-amber-200 bg-amber-50 text-amber-950 motion-reduce:animate-none dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100"
          : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
      )}
    >
      <span className="relative shrink-0">
        {lit && <StreakBurst reach={22} />}
        <span
          className={cn(
            "relative block",
            lit && "animate-treasure-pop motion-reduce:animate-none",
          )}
        >
          <StreakIcon icon={STREAK_ICONS[count - 1]} size={24} unlit={!lit} />
        </span>
      </span>
      <span
        key={count}
        data-testid="demo-streak-count"
        className={cn(
          "inline-block",
          lit && "animate-number-roll motion-reduce:animate-none",
        )}
      >
        {count}
      </span>
    </span>
  );
}

/**
 * The film's lesson: a check-in that teaches back, Mentor beside it (a bottom
 * sheet below lg, as in the app) and the header streak. Every state is laid
 * out from the start and shown or hidden, so the scene never changes height.
 */
function Lesson({ frame: f }: { frame: Frame }) {
  const done = f.picked === RIGHT;
  // On a phone Mentor is a sheet: up once asked, down as the cursor heads back
  const sheetUp = f.asked && !done && f.cursor !== RIGHT;

  return (
    <div className="bg-raised relative overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3 sm:px-6">
        <p className="text-ui text-fg font-semibold">Joining Tables with SQL</p>
        <p className="text-meta text-muted">Lesson 2 of 4</p>
        <span className="flex gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={cn(
                "duration-slow h-1.5 w-7 rounded-full transition-colors sm:w-8",
                i === 0 || (i === 1 && done)
                  ? "bg-accent"
                  : i === 1
                    ? "bg-accent/35"
                    : "bg-muted",
              )}
            />
          ))}
        </span>
        <span className="ml-auto">
          <DemoStreak lit={done} />
        </span>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="px-5 py-5 sm:px-8 sm:py-6">
          <p className="text-title-sm text-ink font-bold tracking-tight">
            Inner joins keep only matching rows
          </p>
          <p
            data-cursor-target="rest"
            className={cn(
              "text-body text-fg duration-slow -mx-1.5 mt-2 rounded-md px-1.5 leading-relaxed transition-colors",
              f.flash && "bg-amber-100 dark:bg-amber-400/15",
            )}
          >
            An{" "}
            <mark className="bg-hl-yellow text-fg rounded-sm px-0.5">
              INNER JOIN returns a row only when the join condition matches in
              both tables.
            </mark>{" "}
            A student with no enrollment simply doesn&rsquo;t appear.
          </p>

          <div className="bg-subtle/60 mt-4 rounded-xl border p-4">
            <p className="text-body text-fg font-semibold">
              Which rows does{" "}
              <code className="bg-inline-code-bg text-inline-code-text rounded px-1 py-0.5 font-mono text-[0.875em]">
                students INNER JOIN enrollments
              </code>{" "}
              return?
            </p>
            <div className="mt-3 space-y-2">
              {OPTIONS.map((o) => {
                const isPicked = f.picked === o.id;
                return (
                  <div
                    key={o.id}
                    data-testid="demo-option"
                    data-cursor-target={o.id}
                    data-state={
                      isPicked ? (o.right ? "right" : "wrong") : "open"
                    }
                    className={cn(
                      "text-ui duration-fast flex w-full items-center gap-3 rounded-lg border px-3.5 py-2 transition-[color,background-color,border-color,transform]",
                      !isPicked && "bg-raised text-fg",
                      !isPicked &&
                        f.hover === o.id &&
                        "border-accent bg-accent-soft scale-[0.99]",
                      !isPicked && done && "opacity-60",
                      isPicked &&
                        o.right &&
                        "border-success-border bg-success-soft text-success",
                      isPicked &&
                        !o.right &&
                        "border-danger-border bg-danger-soft text-danger",
                    )}
                  >
                    <span className="flex-1">{o.text}</span>
                    {isPicked &&
                      (o.right ? (
                        <Check className="h-4 w-4 shrink-0" />
                      ) : (
                        <X className="h-4 w-4 shrink-0" />
                      ))}
                  </div>
                );
              })}
            </div>

            {/* Both answers share one cell, so it's always as tall as the longer */}
            <div className="text-ui mt-3 grid leading-relaxed">
              <div
                style={show(f.picked === WRONG)}
                className={cn(FADE, "col-start-1 row-start-1")}
              >
                <p className="text-danger font-semibold">Not quite.</p>
                <p className="text-muted mt-0.5">{wrong.feedback}</p>
                <span
                  data-cursor-target="ask"
                  style={show(!f.asked)}
                  className={cn(
                    FADE,
                    "border-mentor-line text-mentor-text mt-2 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold",
                    f.hover === "ask"
                      ? "bg-raised scale-[0.97]"
                      : "bg-mentor-soft",
                  )}
                >
                  <Sparkles className="text-mentor h-4 w-4" />
                  Ask Mentor why
                </span>
              </div>
              <div
                style={show(done)}
                className={cn(FADE, "col-start-1 row-start-1")}
              >
                <p className="text-success font-semibold">
                  That&rsquo;s right!
                </p>
                <p className="text-muted mt-0.5">{right.feedback}</p>
                <p className="text-fg mt-2 font-medium">
                  Lesson complete. Your streak is lit for today.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div
          data-testid="demo-mentor"
          data-open={sheetUp}
          className={cn(
            "border-mentor-line bg-mentor-soft text-ui p-4 lg:border-l",
            "max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:rounded-t-2xl max-lg:border-t max-lg:shadow-lg max-lg:transition-transform max-lg:duration-500 max-lg:ease-out",
            !sheetUp && "max-lg:translate-y-full",
          )}
        >
          <p className="text-mentor-text flex items-center gap-2 font-semibold">
            <Sparkles className="text-mentor h-4 w-4" />
            Mentor
          </p>
          {/* Every bubble is laid out from the start, so the panel never grows */}
          <div className="mt-3 space-y-2.5">
            <Bubble from="mentor" shown>
              Stuck? Ask me about this lesson. I answer from what it says, and I
              won&rsquo;t give away the check-in.
            </Bubble>
            <Bubble from="you" shown={f.asked}>
              Why isn&rsquo;t &ldquo;{wrong.text}&rdquo; right?
            </Bubble>
            {/* Mentor's thinking dots, then its reply, in one slot */}
            <div className="grid">
              <div
                data-testid="mentor-thinking"
                style={show(f.asked && !f.replied)}
                className={cn(
                  RISE,
                  "col-start-1 row-start-1 self-start",
                  !(f.asked && !f.replied) && "translate-y-2",
                )}
              >
                <span className="border-mentor-line bg-raised inline-flex gap-1 rounded-xl border px-3.5 py-3.5">
                  {[0, 160, 320].map((delay) => (
                    <span
                      key={delay}
                      style={{ animationDelay: `${delay}ms` }}
                      className="bg-mentor h-1.5 w-1.5 animate-bounce rounded-full motion-reduce:animate-none"
                    />
                  ))}
                </span>
              </div>
              <Bubble
                from="mentor"
                shown={f.replied}
                className="col-start-1 row-start-1"
              >
                What does an inner join do with a row that has no match in the
                other table? Your pick keeps those rows, so it doesn&rsquo;t
                fit.{" "}
                <span
                  data-cursor-target="source"
                  className={cn(
                    "font-semibold underline underline-offset-2 transition-colors",
                    f.hover === "source"
                      ? "text-accent-text-hover"
                      : "text-accent-text",
                  )}
                >
                  The first paragraph goes into it.
                </span>
              </Bubble>
            </div>
            <Bubble from="mentor" shown={done}>
              Nice. The next lesson covers outer joins, for when you need every
              student back.
            </Bubble>
          </div>
        </div>
      </div>
    </div>
  );
}

/** What the lesson shows; it redraws only when one of these changes. */
const LESSON_KEYS = [
  "picked",
  "asked",
  "replied",
  "flash",
  "hover",
  "cursor",
] as const;

export const LessonScene = memo(Lesson, (a, b) =>
  LESSON_KEYS.every((k) => a.frame[k] === b.frame[k]),
);
