import { isEnrollmentComplete } from "@/lib/enrollment-completion";
import type { PickedBadge } from "@/types/droplet-badge";

/** The enrollment fields the Badges tab reads. */
export type BadgeEnrollment = {
  id: number;
  isComplete?: boolean | null;
  completionDate?: Date | string | null;
  viewedLessons?: { id: number }[] | null;
  droplet?: {
    id: number;
    name: string;
    slug: string;
    lessons?: { id: number }[] | null;
  } | null;
};

/** One badge on the Badges tab: the droplet's badge and when the student finished it. */
export type EarnedBadgeItem = {
  dropletId: number;
  name: string;
  slug: string;
  title: string;
  emblemSvg: string;
  finishedAt: string | null;
};

const time = (date: string | null) => (date ? Date.parse(date) || 0 : 0);

/**
 * Joins the student's finished droplets with the droplets' picked badges (by
 * numeric droplet id), newest finish first. Droplets with no badge and
 * unfinished enrollments are left out. Nothing is saved per student, so
 * students who finished before the badge existed get it too (ODY-991).
 */
export function buildEarnedBadges(
  enrollments: BadgeEnrollment[],
  badges: PickedBadge[],
): EarnedBadgeItem[] {
  const byDroplet = new Map(badges.map((badge) => [badge.dropletId, badge]));
  const items = new Map<number, EarnedBadgeItem>();
  for (const enrollment of enrollments) {
    const droplet = enrollment.droplet;
    const badge = droplet && byDroplet.get(droplet.id);
    if (!droplet || !badge || !isEnrollmentComplete(enrollment)) continue;
    const date = enrollment.completionDate;
    const finishedAt = date ? new Date(date).toISOString() : null;
    const seen = items.get(droplet.id);
    if (seen && time(seen.finishedAt) >= time(finishedAt)) continue;
    items.set(droplet.id, {
      dropletId: droplet.id,
      name: droplet.name,
      slug: droplet.slug,
      title: badge.title,
      emblemSvg: badge.emblemSvg,
      finishedAt,
    });
  }
  return [...items.values()].sort(
    (a, b) =>
      time(b.finishedAt) - time(a.finishedAt) || b.dropletId - a.dropletId,
  );
}

/** "1 badge" or "12 badges". */
export const badgeCountLabel = (count: number) =>
  `${count} ${count === 1 ? "badge" : "badges"}`;
