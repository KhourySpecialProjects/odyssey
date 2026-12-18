import {
  BookOpen,
  LockKeyhole,
  MessageCircleQuestion,
  Sparkles,
} from "lucide-react";
import { MENTOR_NOT_COVERED } from "@/lib/mentor/prompt";

const RULES = [
  {
    icon: BookOpen,
    title: "It answers from the lesson you're reading",
    body: "Your question goes to Mentor with the lesson, and its answer cites the passages it used.",
  },
  {
    icon: MessageCircleQuestion,
    title: "It says so when the lessons don't cover something",
    quote: MENTOR_NOT_COVERED,
  },
  {
    icon: LockKeyhole,
    title: "It never gives away a check-in",
    body: "Pick a wrong answer and it asks why that pick might not fit, then points you to the passage.",
  },
];

/** Mentor's ground rules, on Mentor's own tint: the page's quiet passage. */
export function MentorBand() {
  return (
    <section
      aria-labelledby="mentor-heading"
      className="border-mentor-line bg-mentor-soft border-y"
    >
      <div className="max-w-container mx-auto grid gap-6 px-6 py-10 sm:gap-10 sm:py-14 lg:grid-cols-12 lg:gap-16 lg:py-16">
        <div className="lg:col-span-5">
          <Sparkles
            className="text-mentor h-8 w-8 max-sm:hidden"
            aria-hidden="true"
          />
          <h2
            id="mentor-heading"
            className="text-mentor-text text-[1.75rem] leading-[2.125rem] font-extrabold tracking-[-0.03em] text-balance sm:mt-4 sm:text-[2.5rem] sm:leading-[2.875rem]"
          >
            Mentor helps without handing you the answer.
          </h2>
          <p className="text-body text-muted mt-4 max-w-[30rem] max-sm:hidden">
            An AI study companion inside every lesson. Open it with Ask Mentor
            when something doesn&rsquo;t click.
          </p>
        </div>
        <ul className="divide-mentor-line border-mentor-line divide-y border-y lg:col-span-7">
          {RULES.map(({ icon: Icon, title, body, quote }) => (
            <li
              key={title}
              className="grid grid-cols-[auto_1fr] gap-4 py-4 sm:py-5"
            >
              <Icon className="text-mentor mt-0.5 h-5 w-5" aria-hidden="true" />
              <div>
                <p className="text-card text-fg font-semibold">{title}</p>
                {body && (
                  <p className="text-ui sm:text-body text-muted mt-1">{body}</p>
                )}
                {quote && (
                  <p className="border-mentor-line bg-raised text-fg text-ui mt-2.5 inline-block rounded-xl border px-3.5 py-2.5">
                    &ldquo;{quote}&rdquo;
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
