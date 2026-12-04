import Link from "next/link";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { DropletBadge } from "@/components/badges/droplet-badge";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import {
  badgeCountLabel,
  buildEarnedBadges,
  type BadgeEnrollment,
} from "@/lib/badges/earned-list";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { getPickedBadges } from "@/lib/requests/droplet-badge";
import { fetchAllPages } from "@/lib/strapi-pagination";
import type { PickedBadge } from "@/types/droplet-badge";

export const metadata: Metadata = {
  title: "Badges",
  description: "Every badge you have earned.",
};

const PICKED_LIMIT = 100;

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

/** The picked badges of these droplets, 100 ids at a time; null when any read fails. */
async function readBadges(dropletIds: number[]): Promise<PickedBadge[] | null> {
  const badges: PickedBadge[] = [];
  for (let i = 0; i < dropletIds.length; i += PICKED_LIMIT) {
    const result = await getPickedBadges(dropletIds.slice(i, i + PICKED_LIMIT));
    if (!result.ok) {
      console.error("Badges tab read failed:", result.error);
      return null;
    }
    badges.push(...result.data);
  }
  return badges;
}

export default async function BadgesPage() {
  const user = await getCurrentUser();
  const userId = await getAuthorizedUserId(user);
  if (!userId) return notFound();

  const enrollments = await readEnrollments(userId);
  const ids = [
    ...new Set(enrollments.flatMap((e) => (e.droplet ? [e.droplet.id] : []))),
  ];
  const badges = ids.length > 0 ? await readBadges(ids) : [];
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
      <ul className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">
        {earned.map((item) => (
          <li key={item.dropletId}>
            <Link
              href={`/d/${item.slug}`}
              className="flex flex-col items-center gap-2 text-center"
            >
              <DropletBadge
                size="md"
                title={item.title}
                emblemSvg={item.emblemSvg}
              />
              <span className="text-foreground text-sm font-medium">
                {item.name}
              </span>
              {item.finishedAt && (
                <time
                  dateTime={item.finishedAt}
                  className="text-muted-foreground text-xs"
                >
                  {new Date(item.finishedAt).toLocaleDateString("en-US", {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  })}
                </time>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
