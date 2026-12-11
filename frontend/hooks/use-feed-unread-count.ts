import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakUnread } from "@/components/streaks/streak-feed-card";

/**
 * The My Feed badge's number: unread announcements (the live feed's count,
 * then `freshCount`, then the store's server copy) plus the unread streak card.
 */
export function useFeedUnreadCount(
  userId: number | undefined,
  freshCount?: number | null,
): number {
  const announcements = useFeedUnreadStore(
    (s) => s.feedCount ?? freshCount ?? s.serverCount ?? 0,
  );
  const streakUnread = useStreakUnread(userId ?? 0);
  return Math.max(0, announcements) + (streakUnread ? 1 : 0);
}
