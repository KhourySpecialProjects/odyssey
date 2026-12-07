"use client";

import { usePathname } from "next/navigation";

const SUBHEADINGS: Record<string, string> = {
  "/home": "Check out what's happening right now.",
  "/home/droplets": "View and manage your enrolled droplets.",
  "/home/playlists": "View and manage your saved playlists.",
  "/home/voyages": "View and manage your learning voyages.",
  "/home/badges": "Every badge you have earned.",
  "/home/favorited": "View and manage your favorited droplets.",
  "/home/archived": "View and manage your archived content.",
};

export function ActivityGreeting({
  firstName,
  firstTime,
}: {
  firstName?: string | null;
  firstTime?: boolean;
}) {
  const pathname = usePathname();
  const subheading = SUBHEADINGS[pathname] || "View and manage your content.";
  const name = firstName || "there";
  const greeting = firstTime ? `Hi, ${name}!` : `Welcome back, ${name}!`;

  return (
    <div className="mb-5 shrink-0">
      <h1 className="text-3xl font-semibold text-black dark:text-white">
        {greeting}
      </h1>
      <p className="mt-1 text-sm text-[#475569] md:text-base dark:text-slate-400">
        {subheading}
      </p>
    </div>
  );
}
