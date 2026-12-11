import { DateTime } from "luxon";
import type { Droplet } from "@/types";

/** Query param that opens a lesson in Read mode (`?view=read`) */
export const REVIEW_VIEW_PARAM = "view";

/** The reviewer's overview and bar copy (ODY-1004). */
export const REVIEW_COPY = {
  breadcrumb: "Review",
  lessonsHeading: "Lessons to review",
  lessonsHelper:
    "Open each lesson to read it as students will. Your place is tracked in the bar below.",
  startReading: "Start reading",
  notViewed: "Not viewed yet",
  viewed: "Viewed",
  changed: "Changed in this edit",
  removed: "Removed in this edit: ",
  requestChanges: "Request changes",
  approve: "Approve & publish",
  submittedBy: "Submitted by ",
  submitted: "Submitted",
  waitingUnderDay: "waiting under a day",
} as const;

const ZONE = "America/New_York";

export const viewedLabel = (n: number, total: number) =>
  `Viewed ${n} of ${total} lessons`;

/** "Submitted by Ada Lovelace · Mon, Sep 28 · waiting 2 days", or null when nothing is known. */
export function submittedLine(
  { submittedAt, submittedBy }: Pick<Droplet, "submittedAt" | "submittedBy">,
  now: Date,
): string | null {
  const name = [submittedBy?.firstName, submittedBy?.lastName]
    .filter(Boolean)
    .join(" ");
  if (!submittedAt && !submittedBy) return null;
  const parts = [
    name ? `${REVIEW_COPY.submittedBy}${name}` : REVIEW_COPY.submitted,
  ];
  if (submittedAt) {
    const at = DateTime.fromISO(submittedAt, { zone: ZONE });
    const days = Math.floor(
      DateTime.fromJSDate(now, { zone: ZONE }).diff(at, "days").days,
    );
    parts.push(at.toFormat("ccc, LLL d"));
    parts.push(
      days < 1
        ? REVIEW_COPY.waitingUnderDay
        : `waiting ${days} day${days === 1 ? "" : "s"}`,
    );
  }
  return parts.join(" · ");
}
