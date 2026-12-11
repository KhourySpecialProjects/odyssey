"use client";

import { useEffect, type ReactNode } from "react";
import { iconsFor, unlockedMessage } from "@/lib/streak-messages";
import { addDays, type Streak, type StreakIconInfo } from "@/lib/streaks";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";
import { StreakIcon } from "./streak-icon";
import { FeedRow, FeedTime } from "@/components/feed/feed-row";
import { STREAK_ROW } from "@/lib/feed-colors";

// The activity feed's streak card (ODY-919): the icon the learner's current
// streak unlocked last. It isn't an announcement, so whether it's been read
// is kept in this browser, keyed by the unlock: the next one shows as unread.

type Unlock = {
  icon: StreakIconInfo;
  /** The learner's date the icon unlocked */
  date: string;
  /** Unique to this unlock in this streak */
  key: string;
};

/** The icon the current streak unlocked last, and when; null with no streak */
export function latestUnlock(
  streak: Pick<Streak, "current" | "startedOn">,
): Unlock | null {
  const { icon } = iconsFor(streak.current);
  if (!icon || !streak.startedOn) return null;
  return {
    icon,
    date: addDays(streak.startedOn, icon.day - 1),
    key: `${streak.startedOn}:${icon.day}`,
  };
}

const storageKey = (userId: number) => `streak-card-read:${userId}`;

function loadRead(userId: number): string | null {
  try {
    return localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

/** False when storage is blocked: it reads as unread again next visit. */
function saveRead(userId: number, key: string | null): boolean {
  try {
    if (key) localStorage.setItem(storageKey(userId), key);
    else localStorage.removeItem(storageKey(userId));
    return true;
  } catch {
    return false;
  }
}

/** Loads the card's read marker into the shared store; undefined until then. */
function useStreakReadKey(userId: number) {
  const readKey = useFeedUnreadStore((s) => s.streakReadKey);
  useEffect(() => {
    const s = useFeedUnreadStore.getState();
    // A mark this session couldn't save beats the stale stored one, e.g.
    // when the phone menu's bell mounts
    if (s.streakReadUnsaved === userId) return;
    s.setStreakReadKey(loadRead(userId));
  }, [userId]);
  return readKey;
}

/** Whether the streak card is unread: counts +1 on the My Feed badge. */
export function useStreakUnread(userId: number): boolean {
  const streak = useStreakStore((s) => s.streak);
  const readKey = useStreakReadKey(userId);
  const unlock = streak && latestUnlock(streak);
  return !!unlock && readKey !== undefined && readKey !== unlock.key;
}

/**
 * The streak card for the feed's `tab`, or null when it belongs on the
 * other tab, there's no streak, or `shown` is false (a later page).
 */
export function useStreakFeedCard(
  userId: number,
  tab: "unread" | "read",
  shown = true,
): ReactNode {
  const streak = useStreakStore((s) => s.streak);
  const readKey = useStreakReadKey(userId);

  const unlock = streak && latestUnlock(streak);
  if (!shown || !unlock) return null;
  const isRead = readKey === unlock.key;
  if ((tab === "read") !== isRead) return null;

  const mark = (key: string | null) => {
    const saved = saveRead(userId, key);
    useFeedUnreadStore.getState().setStreakReadKey(key, saved ? null : userId);
  };
  return (
    <StreakFeedCard
      unlock={unlock}
      onMarkRead={isRead ? undefined : () => mark(unlock.key)}
      onMarkUnread={isRead ? () => mark(null) : undefined}
    />
  );
}

/** A row of the activity list (ODY-1031), led by the unlocked icon */
function StreakFeedCard({
  unlock: { icon, date },
  onMarkRead,
  onMarkUnread,
}: {
  unlock: Unlock;
  onMarkRead?: () => void;
  onMarkUnread?: () => void;
}) {
  return (
    <FeedRow
      tone={STREAK_ROW}
      leading={
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center"
        >
          <StreakIcon icon={icon} size={32} />
        </span>
      }
      meta={<FeedTime value={date} dateOnly />}
      onMarkRead={onMarkRead}
      onMarkUnread={onMarkUnread}
    >
      <p className="font-medium">
        You reached a {icon.day}-day streak and unlocked {icon.name}!
      </p>
      <p className="text-muted">{unlockedMessage(icon.day)}</p>
    </FeedRow>
  );
}
