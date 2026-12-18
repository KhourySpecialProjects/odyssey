import { render } from "@testing-library/react";
import { FeedContainer } from "@/components/feed/feed-container";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";

beforeEach(() => {
  useFeedUnreadStore.setState({
    serverCount: 6,
    feedCount: null,
    streakReadKey: undefined,
  });
});

describe("FeedContainer unread seeding (ODY-1028)", () => {
  it.each([
    ["seeds the layout's count", 4, 4],
    ["leaves the stored count alone when the read failed", null, 6],
  ])("%s", (_name, unreadCount, expected) => {
    render(
      <FeedContainer unreadCount={unreadCount}>
        <div />
      </FeedContainer>,
    );
    expect(useFeedUnreadStore.getState().serverCount).toBe(expected);
  });
});
