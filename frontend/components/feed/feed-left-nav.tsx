"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconArchive,
  IconAward,
  IconDroplet,
  IconHeart,
  IconLayoutList,
  IconMap,
  IconMessageChatbot,
  IconNews,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { formatUnreadCount } from "@/lib/unread-count";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakUnread } from "@/components/streaks/streak-feed-card";
import { RailTooltip } from "@/components/app-sidebar/rail-tooltip";
import { UnreadBadge } from "./unread-badge";

const TABS = [
  { href: "/home", label: "My Feed", Icon: IconNews },
  { href: "/home/droplets", label: "My Droplets", Icon: IconDroplet },
  { href: "/home/playlists", label: "My Playlists", Icon: IconLayoutList },
  { href: "/home/voyages", label: "My Voyages", Icon: IconMap },
  { href: "/home/badges", label: "Badges", Icon: IconAward },
  { href: "/home/favorited", label: "My Favorited", Icon: IconHeart },
  {
    href: "/home/mentor-chats",
    label: "Mentor Chats",
    Icon: IconMessageChatbot,
  },
  { href: "/home/archived", label: "Archived", Icon: IconArchive },
];

export function FeedLeftNav({
  userId,
  unreadCount,
  collapsed = false,
}: {
  userId: number;
  /** A fresher count than the store's server copy, shown until the feed owns the count */
  unreadCount?: number;
  /** Icons only, each named by a tooltip; the count becomes a dot (ODY-1052) */
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const announcements = useFeedUnreadStore(
    (s) => s.feedCount ?? unreadCount ?? s.serverCount ?? 0,
  );
  const streakUnread = useStreakUnread(userId);
  const feedUnread = announcements + (streakUnread ? 1 : 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto py-6">
      <nav aria-label="Content sections" className="flex-1">
        <ul className="space-y-0.5 px-3">
          {TABS.map(({ href, label, Icon }) => {
            const isActive = pathname === href;
            const isFeed = href === "/home";
            const badgeText = isFeed ? formatUnreadCount(feedUnread) : null;
            return (
              <li key={href}>
                <RailTooltip
                  label={badgeText ? `${label} · ${badgeText} unread` : label}
                  enabled={collapsed}
                >
                  <Link
                    href={href}
                    className={cn(
                      "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[#287697]/10 text-[#287697] dark:bg-[#287697]/20 dark:text-[#4AABCF]"
                        : "text-[#344054] hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive
                          ? "text-[#287697] dark:text-[#4AABCF]"
                          : "text-[#667085] dark:text-slate-400",
                      )}
                      stroke={1.75}
                    />
                    <span
                      className={
                        collapsed
                          ? "sr-only"
                          : "flex-1 truncate whitespace-nowrap"
                      }
                    >
                      {label}
                    </span>
                    {isFeed && (
                      <UnreadBadge count={feedUnread} dot={collapsed} />
                    )}
                  </Link>
                </RailTooltip>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
