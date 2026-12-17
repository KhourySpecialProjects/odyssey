"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { NotificationPanel } from "./notification-panel";
import { useFeedUnreadCount } from "@/hooks/use-feed-unread-count";
import { formatUnreadCount } from "@/lib/unread-count";
import { cn } from "@/lib/utils";

const pillCls =
  "bg-accent text-on-accent text-label inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 font-semibold";

/**
 * The top bar's bell (ODY-1028): the My Feed unread count, opening a panel of
 * unread notifications. Phones get a "Notifications" row linking to the feed.
 */
export function NotificationBell({
  userId,
  zone,
  variant = "bar",
  rowClassName,
  onClick,
}: {
  userId: number | undefined;
  /** The learner's IANA zone for the panel's times */
  zone?: string;
  variant?: "bar" | "menu";
  /** The menu's row classes, for the "menu" variant */
  rowClassName?: string;
  onClick?: () => void;
}) {
  const count = useFeedUnreadCount(userId);
  const pill = formatUnreadCount(count);
  const pathname = usePathname();
  const active = pathname === "/home";
  const [open, setOpen] = useState(false);
  // Following a link inside the panel closes it
  useEffect(() => setOpen(false), [pathname]);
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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={label}
        className={cn(
          "text-muted hover:text-fg hover:bg-subtle focus-visible:outline-focus duration-fast data-[state=open]:bg-subtle data-[state=open]:text-fg relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex",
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
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Notifications"
        className="bg-surface text-fg dark:bg-surface dark:text-fg w-[min(26rem,calc(100vw-1rem))] overflow-hidden rounded-xl border p-0 shadow-lg dark:border"
        onClick={(e) => {
          // A same-page link doesn't change the path, so close here too
          if ((e.target as HTMLElement).closest("a[href]")) setOpen(false);
        }}
      >
        {userId !== undefined && (
          <NotificationPanel userId={userId} unreadCount={count} zone={zone} />
        )}
      </PopoverContent>
    </Popover>
  );
}
