import { render } from "@testing-library/react";
import { FeedContainer } from "@/components/feed/feed-container";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import type { AuthorizedUser } from "@/types";

jest.mock("@/components/friends/friend-request-feed-block", () => ({
  FriendRequestFeedBlock: () => null,
}));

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
      <FeedContainer
        authUser={{ id: 7 } as AuthorizedUser}
        unreadCount={unreadCount}
      >
        <div />
      </FeedContainer>,
    );
    expect(useFeedUnreadStore.getState().serverCount).toBe(expected);
  });
});
