"use client";

import React, { useState, useLayoutEffect, useEffect } from "react";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";

export function FeedContainer({
  unreadCount,
  aside,
  children,
}: {
  unreadCount: number | null;
  /** Cards for the right column; they stack under the content below lg. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [headerHeight, setHeaderHeight] = useState(69);

  useEffect(() => {
    if (unreadCount !== null) {
      useFeedUnreadStore.getState().setServerCount(unreadCount);
    }
  }, [unreadCount]);

  useLayoutEffect(() => {
    const update = () => {
      const header = document.querySelector<HTMLElement>(".sticky.top-0.z-50");
      if (header) setHeaderHeight(header.getBoundingClientRect().height);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <>
      {/* Content row: center + right column. The left sidebar is the app's (ODY-1052) */}
      <div
        className="flex flex-col items-stretch lg:flex-row"
        style={{ "--header-h": `${headerHeight}px` } as React.CSSProperties}
      >
        {/* The page scrolls as a whole, so the feed gets room below the strip (ODY-959) */}
        <div className="min-w-0 flex-1 lg:min-h-[calc(100vh-var(--header-h))]">
          {children}
        </div>

        {/* 320px, then 384px on wide screens, so the streak calendar isn't cramped */}
        <aside className="flex w-full shrink-0 flex-col gap-4 px-4 py-6 lg:w-80 2xl:w-96">
          {aside}
        </aside>
      </div>
    </>
  );
}
