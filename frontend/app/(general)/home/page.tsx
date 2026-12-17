import { Suspense } from "react";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FeedCenterContent } from "@/components/feed/feed-center-content";
import {
  parseFilters,
  toFeedRoles,
} from "@/components/feed/feed-filter-params";
import { HeroSkeleton } from "@/components/home/hero-skeleton";
import { HomeTabs } from "@/components/home/home-tabs";
import { MentorChatsSkeleton } from "@/components/home/mentor-chats-skeleton";
import { MentorChatsPanel } from "@/components/home/mentor-chats-panel";
import { HomeHero } from "@/components/home/home-hero";
import { RecommendationStrip } from "@/components/recommendations/recommendation-strip";
import { ActivityRecommendations } from "@/components/recommendations/activity-recommendations";
import { getCurrentUser } from "@/lib/auth/session";
import { getHomeHero } from "@/lib/home/get-home-hero";
import type { HomeHero as HomeHeroData } from "@/lib/home/hero";
import { getRecommendations } from "@/lib/recommendations";
import { getCachedUserSocial } from "@/lib/requests/cached";
import {
  type FeedPage as FeedPageData,
  fetchAnnouncements,
} from "@/lib/requests/feed";
import { AnnouncementType, AuthorizedUser } from "@/types";

export const metadata: Metadata = {
  title: "Feed",
  description: "Your personalized activity feed.",
};

const LEGACY_TAB_REDIRECTS: Record<string, string> = {
  droplets: "/home/droplets",
  playlists: "/home/playlists",
  voyages: "/home/voyages",
  archived: "/home/archived",
  favorited: "/home/favorited",
};

type Props = {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function FeedPage({ searchParams }: Props) {
  const params = await searchParams;
  const tab = params?.tab;
  if (typeof tab === "string" && LEGACY_TAB_REDIRECTS[tab]) {
    redirect(LEGACY_TAB_REDIRECTS[tab]);
  }

  const user = await getCurrentUser();
  if (!user?.email) return notFound();

  // Page 1 of the Unread tab for the URL's filters (same parse the client
  // uses), started before the social-graph await so the two overlap. A failed
  // fetch resolves to null and the client fetches it instead.
  const filters = params?.filters;
  const roles = toFeedRoles(
    parseFilters((Array.isArray(filters) ? filters[0] : filters) ?? null),
  );
  const initialPage =
    roles.length > 0
      ? fetchAnnouncements(1, roles, { archived: false }).catch((error) => {
          console.error("Error prefetching feed:", error);
          return null;
        })
      : Promise.resolve(null);

  const authUser = await getCachedUserSocial(user.email);
  if (!authUser) return notFound();

  return (
    <div className="flex h-full flex-col">
      <Suspense fallback={<HeroSkeleton />}>
        <HomeHero userId={authUser.id} />
      </Suspense>
      <HomeTabs
        userId={authUser.id}
        forYou={
          <Suspense
            fallback={<RecommendationStrip recommendations={[]} isLoading />}
          >
            <RecommendedForYou userId={authUser.id} />
          </Suspense>
        }
        activity={
          <Suspense
            fallback={<FeedCenterContent authUser={authUser} pending />}
          >
            <SeededFeed
              authUser={authUser}
              roles={roles}
              initialPage={initialPage}
            />
          </Suspense>
        }
        mentorChats={
          <Suspense fallback={<MentorChatsSkeleton />}>
            <MentorChats userId={authUser.id} />
          </Suspense>
        }
      />
    </div>
  );
}

// Enough picks for Refresh to page through a few times (ODY-959)
const ACTIVITY_PICKS = 12;

async function RecommendedForYou({ userId }: { userId: number }) {
  const picks = await getRecommendations(userId, {
    surface: "activity",
    limit: ACTIVITY_PICKS,
  });
  return <ActivityRecommendations initialPicks={picks} />;
}

/** Where the Ask box points: the hero's resume target, else Explore. */
function askHrefFor(hero: HomeHeroData | null): string {
  if (hero?.kind === "droplet") return hero.href;
  if (hero?.kind === "voyage" && hero.stats.continueTarget) {
    return hero.stats.continueTarget.href;
  }
  return "/explore";
}

/** The hero read (cached, never throws) runs alongside the chats read. */
function MentorChats({ userId }: { userId: number }) {
  return <MentorChatsPanel askHref={getHomeHero(userId).then(askHrefFor)} />;
}

async function SeededFeed({
  authUser,
  roles,
  initialPage,
}: {
  authUser: AuthorizedUser;
  roles: AnnouncementType[];
  initialPage: Promise<FeedPageData | null>;
}) {
  const page = await initialPage;
  return (
    <FeedCenterContent
      authUser={authUser}
      initialFeed={page ? { roles, page } : undefined}
    />
  );
}
