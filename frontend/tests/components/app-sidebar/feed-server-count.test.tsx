import { render } from "@testing-library/react";
import { FeedServerCount } from "@/components/app-sidebar/feed-server-count";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";

beforeEach(() => {
  useFeedUnreadStore.setState({
    serverCount: 6,
    feedCount: null,
    streakReadKey: undefined,
  });
});

describe("FeedServerCount (ODY-1028)", () => {
  it.each([
    ["seeds a number", 4, 4],
    ["seeds 0", 0, 0],
    ["leaves the stored count alone on null", null, 6],
  ])("%s", (_name, count, expected) => {
    render(<FeedServerCount count={count} />);
    expect(useFeedUnreadStore.getState().serverCount).toBe(expected);
  });
});
