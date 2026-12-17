"use client";

import { iconsFor } from "@/lib/streak-messages";
import { STREAK_ICONS, type Streak } from "@/lib/streaks";
import { useStreakStore } from "@/stores/streak-store";
import { StreakCalendar } from "../streaks/streak-calendar";
import { StreakIcon } from "../streaks/streak-icon";
import { HomePanel } from "./home-panel";

function hint({ current, litToday }: Streak): string {
  if (current === 0) return "Finish any lesson to start your streak.";
  return litToday
    ? `Done for today. Come back tomorrow to make it ${current + 1}.`
    : `Finish a lesson today to make it ${current + 1}.`;
}

/** The streak and its calendar; always prefers the store when set (safe: the header pill fills it from the same cached read). */
export function StreakCardBody({ streak: fromServer }: { streak: Streak }) {
  const streak = useStreakStore((s) => s.streak) ?? fromServer;
  const icon = iconsFor(streak.current).icon ?? STREAK_ICONS[0];

  return (
    <HomePanel title="Streak">
      <div className="mb-3 flex items-center gap-3">
        <StreakIcon icon={icon} size={48} unlit={!streak.litToday} />
        <p className="text-ink text-2xl leading-none font-extrabold tabular-nums">
          {streak.current}
          <span className="text-muted ms-1.5 text-sm font-medium">
            day streak
          </span>
        </p>
      </div>
      <StreakCalendar streak={streak} />
      <p className="text-meta text-muted mt-3">{hint(streak)}</p>
    </HomePanel>
  );
}
