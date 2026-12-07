import Link from "next/link";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { EarnedBadgeGrid } from "@/components/badges/earned-badge-grid";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import {
  badgeCountLabel,
  buildEarnedBadges,
  type BadgeEnrollment,
} from "@/lib/badges/earned-list";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { readPickedBadges } from "@/lib/badges/read-picked";
import { fetchAllPages } from "@/lib/strapi-pagination";

export const metadata: Metadata = {
  title: "Badges",
  description: "Every badge you have earned.",
};

function readEnrollments(userId: number) {
  return fetchAllPages<BadgeEnrollment>(
    "/enrollments",
    {
      urlParams: {
        filters: {
          $and: [
            { authorizedUser: { id: { $eq: userId } } },
            { droplet: { id: { $notNull: true } } },
          ],
        },
        fields: ["id", "isComplete", "completionDate"],
        populate: {
          droplet: {
            fields: ["id", "name", "slug"],
            populate: { lessons: { fields: ["id"] } },
          },
          viewedLessons: { fields: ["id"] },
        },
        sort: ["id:asc"],
      },
      next: {
        tags: [CACHE_TAGS.enrollments(userId), CACHE_TAGS.allEnrollments],
        revalidate: 900,
      },
    },
    250,
  );
}

export default async function BadgesPage() {
  const user = await getCurrentUser();
  const userId = await getAuthorizedUserId(user);
  if (!userId) return notFound();

  const enrollments = await readEnrollments(userId);
  const ids = [
    ...new Set(enrollments.flatMap((e) => (e.droplet ? [e.droplet.id] : []))),
  ];
  const badges = ids.length > 0 ? await readPickedBadges(ids) : [];
  if (!badges) {
    return (
      <p role="alert" className="text-muted-foreground text-sm">
        Badges couldn&apos;t load
      </p>
    );
  }

  const earned = buildEarnedBadges(enrollments, badges);
  if (earned.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Finish a droplet to earn your first badge.{" "}
        <Link href="/explore" className="text-brand-600 font-medium underline">
          Explore droplets
        </Link>
      </p>
    );
  }

  return (
    <section aria-label="Badges">
      <p className="text-foreground mb-4 text-sm font-medium">
        {badgeCountLabel(earned.length)}
      </p>
      <EarnedBadgeGrid items={earned} />
    </section>
  );
}
