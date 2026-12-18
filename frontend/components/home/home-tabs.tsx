"use client";

import type { ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Tabs } from "@/components/ui/tabs";
import { useFeedUnreadCount } from "@/hooks/use-feed-unread-count";
import { parseHomeTab } from "@/lib/home/tabs";

/** For you / Activity / Mentor chats; panels stay mounted so the feed keeps its state. */
export function HomeTabs({
  userId,
  forYou,
  activity,
  mentorChats,
}: {
  userId: number | undefined;
  forYou: ReactNode;
  activity: ReactNode;
  mentorChats: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const unread = useFeedUnreadCount(userId);
  const value = parseHomeTab(searchParams.get("tab"));

  function onValueChange(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "for-you") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    // Native history updates useSearchParams without a server round trip.
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <Tabs
      aria-label="Home sections"
      forceMount
      value={value}
      onValueChange={onValueChange}
      items={[
        { value: "for-you", label: "For you", content: forYou },
        {
          value: "activity",
          label: "Activity",
          count: unread || undefined,
          countLabel: "unread",
          content: activity,
        },
        { value: "mentor-chats", label: "Mentor chats", content: mentorChats },
      ]}
    />
  );
}
