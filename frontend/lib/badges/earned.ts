import {
  isEnrollmentComplete,
  type EnrollmentProgress,
} from "@/lib/enrollment-completion";

/** A droplet's badge: its ribbon title and emblem (both fields of ODY-987's PickedBadge). */
export type EarnedBadge = { title: string; emblemSvg: string };

/**
 * The droplet's picked badge, or null when it has none.
 *
 * Stub until ODY-987's badge store is on develop: no droplet has a badge yet.
 * Then this returns the droplet's entry from `getPickedBadges([dropletId])`
 * (cached under `CACHE_TAGS.dropletBadge(dropletId)`), or null on an error.
 */
export async function getDropletBadge(
  _dropletId: number,
): Promise<EarnedBadge | null> {
  return null;
}

/**
 * The badge this student has earned: the droplet's badge once their enrollment
 * is complete. Nothing extra is saved, so students who finished before the
 * droplet had a badge have it too.
 */
export function earnedBadge(
  enrollment: EnrollmentProgress | undefined,
  badge: EarnedBadge | null,
): EarnedBadge | null {
  return badge && enrollment && isEnrollmentComplete(enrollment) ? badge : null;
}
