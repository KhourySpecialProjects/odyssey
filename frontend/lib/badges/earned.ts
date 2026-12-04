import {
  isEnrollmentComplete,
  type EnrollmentProgress,
} from "@/lib/enrollment-completion";
import { getPickedBadges } from "@/lib/requests/droplet-badge";
import { badgeTitle } from "./ribbon";

/** A droplet's badge: its ribbon title and emblem (both fields of ODY-987's PickedBadge). */
export type EarnedBadge = { title: string; emblemSvg: string };

/**
 * The droplet's picked badge from ODY-987's store (cached under
 * `CACHE_TAGS.dropletBadge(dropletId)`), or null when it has none. A failed
 * read is null too, so the Recap still renders without the badge. The ribbon
 * follows the droplet's current name.
 */
export async function getDropletBadge(droplet: {
  id: number;
  name: string;
}): Promise<EarnedBadge | null> {
  const result = await getPickedBadges([droplet.id]);
  if (!result.ok) return null;
  const picked = result.data.find((badge) => badge.dropletId === droplet.id);
  return picked
    ? {
        title: badgeTitle(droplet.name, picked.title),
        emblemSvg: picked.emblemSvg,
      }
    : null;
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
