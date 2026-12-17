import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FeedContainer } from "@/components/feed/feed-container";
import { ActivityGreeting } from "@/components/feed/activity-greeting";
import { CardSkeleton } from "@/components/home/card-skeleton";
import { DueSoonCard } from "@/components/home/due-soon-card";
import { FriendsCard } from "@/components/home/friends-card";
import { StreakCard } from "@/components/home/streak-card";
import { getCurrentUser } from "@/lib/auth/session";
import { getCachedUserSocial } from "@/lib/requests/cached";
import { getUnreadAnnouncementCount } from "@/lib/requests/feed";

export default async function ActivityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user?.email) return notFound();
  const [authUser, unreadCount] = await Promise.all([
    getCachedUserSocial(user.email),
    getUnreadAnnouncementCount(),
  ]);
  if (!authUser) return notFound();

  // Streak and Due soon lead below lg; from lg up Friends is first (the design).
  const aside = (
    <>
      <div className="order-2 empty:hidden lg:order-1">
        <FriendsCard authUser={authUser} />
      </div>
      <div className="order-1 empty:hidden lg:order-2">
        <Suspense fallback={<CardSkeleton />}>
          <StreakCard email={user.email} />
        </Suspense>
      </div>
      <div className="order-1 empty:hidden lg:order-3">
        <Suspense fallback={<CardSkeleton />}>
          <DueSoonCard email={user.email} />
        </Suspense>
      </div>
    </>
  );

  return (
    <div className="w-full">
      <FeedContainer unreadCount={unreadCount} aside={aside}>
        <div className="flex h-full flex-col px-4 py-6 md:px-8">
          <ActivityGreeting
            firstName={authUser.firstName}
            firstTime={authUser.firstTime}
          />
          <div className="min-h-0 flex-1">{children}</div>
        </div>
      </FeedContainer>
    </div>
  );
}
