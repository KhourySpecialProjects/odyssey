import { create } from "zustand";

/**
 * The My Feed unread badge's announcement count (ODY-930). The activity
 * layout seeds `serverCount`; while the feed is mounted it owns the count
 * through `feedCount` (the current filters, plus optimistic ±1). Only set in
 * effects and handlers, so the server's copy of this module stays empty.
 * `streakReadKey` is the streak card's read marker (ODY-919), shared so
 * reading it in the feed lowers the badge; undefined until storage is read.
 */
export const useFeedUnreadStore = create<{
  serverCount: number | null;
  feedCount: number | null;
  streakReadKey: string | null | undefined;
  /** The user whose marker couldn't be saved; storage mustn't replace it */
  streakReadUnsaved: number | null;
  setServerCount: (count: number) => void;
  setFeedCount: (count: number | null) => void;
  adjustFeedCount: (delta: number) => void;
  /** ±delta on whichever count the badge shows, without taking over from the server */
  adjustShownCount: (delta: number) => void;
  setStreakReadKey: (key: string | null, unsavedFor?: number | null) => void;
}>()((set) => ({
  serverCount: null,
  feedCount: null,
  streakReadKey: undefined,
  streakReadUnsaved: null,
  setServerCount: (serverCount) => set({ serverCount }),
  setFeedCount: (feedCount) => set({ feedCount }),
  adjustFeedCount: (delta) =>
    set((s) => ({
      // Unclamped so a rollback undoes its own step; the badge hides <= 0
      feedCount: (s.feedCount ?? s.serverCount ?? 0) + delta,
    })),
  adjustShownCount: (delta) =>
    set((s) =>
      s.feedCount !== null
        ? { feedCount: s.feedCount + delta }
        : s.serverCount !== null
          ? { serverCount: s.serverCount + delta }
          : {},
    ),
  setStreakReadKey: (streakReadKey, unsavedFor = null) =>
    set({ streakReadKey, streakReadUnsaved: unsavedFor }),
}));

/** Fired on window when the header's notification panel changes read state, so an open My Feed refetches */
export const FEED_CHANGED_EVENT = "odyssey:feed-changed";
