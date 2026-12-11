"use client";

import { useEffect } from "react";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";

/** Seeds the My Feed badge's count from the server; renders nothing. */
export function FeedServerCount({ count }: { count: number }) {
  useEffect(() => useFeedUnreadStore.getState().setServerCount(count), [count]);
  return null;
}
