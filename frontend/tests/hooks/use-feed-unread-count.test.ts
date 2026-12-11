import { renderHook } from "@testing-library/react";
import { useFeedUnreadCount } from "@/hooks/use-feed-unread-count";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";
import { makeStreak } from "@/testing/mocks/streakMock";

beforeEach(() => {
  localStorage.clear();
  useFeedUnreadStore.setState({
    serverCount: null,
    feedCount: null,
    streakReadKey: undefined,
  });
  useStreakStore.setState({ streak: null });
});

describe("useFeedUnreadCount (ODY-1028)", () => {
  it.each([
    ["the store's server count only", null, null, 4, false, 4],
    ["a fresh count over the store's", null, 7, 4, false, 7],
    [
      "a null fresh count falling through to the store",
      null,
      null,
      4,
      false,
      4,
    ],
    ["the live feed count over both", 2, 7, 4, false, 2],
    ["an unread streak adding 1", null, null, 4, true, 5],
    ["an unknown count as 0", null, null, null, false, 0],
    ["a negative feed count floored, plus the streak", -1, null, 4, true, 1],
  ])(
    "counts %s",
    (_name, feedCount, freshCount, serverCount, streak, expected) => {
      useFeedUnreadStore.setState({ feedCount, serverCount });
      if (streak) {
        useStreakStore.setState({
          streak: makeStreak({ current: 24, litToday: true }),
        });
      }

      const { result } = renderHook(() => useFeedUnreadCount(7, freshCount));

      expect(result.current).toBe(expected);
    },
  );
});
