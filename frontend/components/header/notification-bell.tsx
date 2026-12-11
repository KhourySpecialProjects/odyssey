"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { useFeedUnreadCount } from "@/hooks/use-feed-unread-count";
import { formatUnreadCount } from "@/lib/unread-count";
import { cn } from "@/lib/utils";

const pillCls =
  "bg-accent text-on-accent text-label inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 font-semibold";

/**
 * The top bar's bell (ODY-1028): the My Feed unread count, linking to the feed.
 * Phones get it as a "Notifications" row in the slide-out menu instead.
 */
export function NotificationBell({
  userId,
  variant = "bar",
  rowClassName,
  onClick,
}: {
  userId: number | undefined;
  variant?: "bar" | "menu";
  /** The menu's row classes, for the "menu" variant */
  rowClassName?: string;
  onClick?: () => void;
}) {
  const count = useFeedUnreadCount(userId);
  const pill = formatUnreadCount(count);
  const active = usePathname() === "/home";
  const label = count > 0 ? `Notifications, ${count} unread` : "Notifications";

  if (variant === "menu") {
    return (
      <Link
        href="/home"
        onClick={onClick}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className={cn(
          rowClassName,
          active && "bg-accent-soft text-accent-text font-semibold",
        )}
      >
        <Bell aria-hidden className="h-4 w-4" />
        Notifications
        {pill && (
          <span aria-hidden="true" className={cn(pillCls, "ml-auto")}>
            {pill}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link
      href="/home"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "text-muted hover:text-fg hover:bg-subtle focus-visible:outline-focus duration-fast relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex",
        active && "bg-subtle text-fg",
      )}
    >
      <Bell aria-hidden className="h-5 w-5" />
      {pill && (
        <span
          aria-hidden="true"
          className={cn(
            pillCls,
            "ring-background absolute -top-0.5 -right-0.5 ring-2",
          )}
        >
          {pill}
        </span>
      )}
    </Link>
  );
}
