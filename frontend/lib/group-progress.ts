/**
 * Progress math for the groups staff view (ODY-1002, Figma "Group cockpit"):
 * the summary bar, the member filters, the sort and each cell's state. Pure,
 * so the grid and tests share it.
 */
import { DateTime } from "luxon";

export type ProgressSort = "name" | "behind";
export type ProgressFilter = "all" | "behind" | "notStarted" | "finished";
/** Figma's Progress cell: not started and due soon, not started, part way, done. */
export type CellState = "notStarted" | "idle" | "progress" | "done";

export type ProgressBuckets = {
  done: number;
  inProgress: number;
  notStarted: number;
};

/** A due date within this many days (or already past) makes "Not started" a warning. */
export const DUE_SOON_DAYS = 7;

/** Counts each percentage as done (100), not started (0) or in progress. */
export function progressBuckets(percentages: number[]): ProgressBuckets {
  const buckets: ProgressBuckets = { done: 0, inProgress: 0, notStarted: 0 };
  for (const pct of percentages) {
    if (pct >= 100) buckets.done++;
    else if (pct <= 0) buckets.notStarted++;
    else buckets.inProgress++;
  }
  return buckets;
}

/** The mean of a member's percentages; 0 when there's nothing to average. */
export function averageProgress(percentages: number[]): number {
  if (percentages.length === 0) return 0;
  return percentages.reduce((sum, pct) => sum + pct, 0) / percentages.length;
}

export function isDueSoon(due: DateTime | null, now: DateTime): boolean {
  return !!due && due <= now.plus({ days: DUE_SOON_DAYS });
}

export function cellState(pct: number, dueSoon: boolean): CellState {
  if (pct >= 100) return "done";
  if (pct > 0) return "progress";
  return dueSoon ? "notStarted" : "idle";
}

/**
 * The item the summary bar is about: the next one due, or else the last one
 * that was due. Null when nothing has a due date.
 */
export function focusColumn<C extends { due: DateTime | null }>(
  columns: C[],
  now: DateTime,
): C | null {
  const dated = columns
    .filter((column) => column.due)
    .sort((a, b) => +a.due! - +b.due!);
  const today = now.startOf("day");
  return (
    dated.find((column) => column.due! >= today) ??
    dated[dated.length - 1] ??
    null
  );
}

/** "Sat, Oct 3" */
export const formatDueDate = (due: DateTime) => due.toFormat("ccc, LLL d");

/** "today", "tomorrow", "in 3 days", "yesterday" or "3 days ago" */
export function relativeDays(due: DateTime, now: DateTime): string {
  const days = Math.round(
    due.startOf("day").diff(now.startOf("day"), "days").days,
  );
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

type SortableMember = {
  id: number;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
};

const nameKey = (m: SortableMember) => m.lastName || m.email;

/**
 * Members by last name (or email), or with "behind" by lowest average
 * progress first, ties by name.
 */
export function sortMembers<M extends SortableMember>(
  members: M[],
  sort: ProgressSort,
  average: (member: M) => number,
): M[] {
  const byName = (a: M, b: M) => nameKey(a).localeCompare(nameKey(b));
  if (sort === "name") return [...members].sort(byName);
  const averages = new Map(members.map((m) => [m.id, average(m)]));
  return [...members].sort(
    (a, b) => averages.get(a.id)! - averages.get(b.id)! || byName(a, b),
  );
}

/**
 * The members a filter keeps. Finished and Not started go by the summary's
 * item (`focus`); Behind means below the group's average overall progress.
 */
export function filterMembers<M>(
  members: M[],
  filter: ProgressFilter,
  focus: (member: M) => number,
  overall: (member: M) => number,
): M[] {
  if (filter === "finished") return members.filter((m) => focus(m) >= 100);
  if (filter === "notStarted") return members.filter((m) => focus(m) <= 0);
  if (filter === "behind") {
    const groupAverage = averageProgress(members.map(overall));
    return members.filter((m) => overall(m) < groupAverage);
  }
  return members;
}

/** Whether a member's name or email contains the search, ignoring case. */
export function matchesSearch(member: SortableMember, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [member.firstName, member.lastName, member.email]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(needle);
}
