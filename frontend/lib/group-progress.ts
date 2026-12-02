/**
 * Progress math for the groups staff view (ODY-1002): the stacked summary bar
 * and the "Behind first" sort. Pure, so the grid and tests share it.
 */

export type ProgressSort = "name" | "behind";

export type ProgressBuckets = {
  done: number;
  inProgress: number;
  notStarted: number;
};

/** Counts each member × item percentage as done (100), not started (0) or in progress. */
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

type SortableMember = {
  id: number;
  email: string;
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
