"use client";

import { useEffect } from "react";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";

/** Seeds the My Feed badge's count from the server (a failed read keeps the last one); renders nothing. */
export function FeedServerCount({ count }: { count: number | null }) {
  useEffect(() => {
    if (count !== null) useFeedUnreadStore.getState().setServerCount(count);
  }, [count]);
  return null;
}
