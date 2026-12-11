import type { ComponentProps } from "react";
import { render as rtlRender, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FeedLeftNav } from "@/components/feed/feed-left-nav";
import { TooltipProvider } from "@/components/ui/tooltip";
import { latestUnlock } from "@/components/streaks/streak-feed-card";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";
import { makeStreak } from "@/testing/mocks/streakMock";

let mockPath = "/home";
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));

beforeEach(() => {
  mockPath = "/home";
  localStorage.clear();
  useFeedUnreadStore.setState({
    serverCount: null,
    feedCount: null,
    streakReadKey: undefined,
  });
  useStreakStore.setState({ streak: null });
});

// The root layout mounts the TooltipProvider the collapsed rail's tooltips use
const render = (ui: React.ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
    ),
  });

const renderNav = (props: Partial<ComponentProps<typeof FeedLeftNav>> = {}) =>
  render(<FeedLeftNav userId={7} {...props} />);

const feedLink = () => screen.getByRole("link", { name: /^My Feed/ });

it.each([
  [0, /^My Feed$/],
  [7, /^My Feed ?, 7 unread$/],
  [250, /^My Feed ?, 250 unread$/],
])("names the link with a count of %i", (count, name) => {
  render(<FeedLeftNav userId={7} unreadCount={count} />);
  expect(screen.getByRole("link", { name })).toBeInTheDocument();
});

it("shows 99+ and only on the My Feed row", () => {
  render(<FeedLeftNav userId={7} unreadCount={250} />);
  expect(feedLink()).toHaveTextContent("99+");
  expect(screen.getByRole("link", { name: "My Droplets" })).toHaveTextContent(
    /^My Droplets$/,
  );
});

it("prefers the feed's count, and adds the streak card while it's unread", () => {
  useFeedUnreadStore.setState({ feedCount: 2 });
  const streak = makeStreak({ current: 24, litToday: true });
  useStreakStore.setState({ streak });
  const { unmount } = render(<FeedLeftNav userId={7} unreadCount={9} />);
  expect(feedLink()).toHaveTextContent("3");
  unmount();

  // Read in the feed (same key the card saves): back to the feed's count
  localStorage.setItem("streak-card-read:7", latestUnlock(streak)!.key);
  render(<FeedLeftNav userId={7} unreadCount={9} />);
  expect(feedLink()).toHaveTextContent("2");
});

it("shows the layout's fresh count, not a stale store value", () => {
  useFeedUnreadStore.setState({ serverCount: 4 });
  render(<FeedLeftNav userId={7} unreadCount={7} />);
  expect(feedLink()).toHaveTextContent("7");
});

it("links to the Badges tab", () => {
  render(<FeedLeftNav userId={7} unreadCount={0} />);
  expect(screen.getByRole("link", { name: "Badges" })).toHaveAttribute(
    "href",
    "/home/badges",
  );
});

it("falls back to the server's count without a fresher one", () => {
  useFeedUnreadStore.setState({ serverCount: 5 });
  renderNav();
  expect(feedLink()).toHaveTextContent("5");
});

it("marks the current page's link", () => {
  mockPath = "/home/voyages";
  renderNav();
  expect(screen.getByRole("link", { name: "My Voyages" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(feedLink()).not.toHaveAttribute("aria-current");
});

describe("collapsed", () => {
  it("keeps every link's name and hides the labels visually", () => {
    renderNav({ collapsed: true });
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    const droplets = screen.getByRole("link", { name: "My Droplets" });
    expect(screen.getByText("My Droplets")).toHaveClass("sr-only");
    expect(droplets).toHaveAttribute("href", "/home/droplets");
  });

  it("turns the count into a dot and keeps it in the link's name", () => {
    renderNav({ collapsed: true, unreadCount: 12 });
    expect(
      screen.getByRole("link", { name: /^My Feed ?, 12 unread$/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("12")).not.toBeInTheDocument();
    expect(screen.getByTestId("unread-dot")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("names an icon in a tooltip on keyboard focus", async () => {
    const user = userEvent.setup();
    renderNav({ collapsed: true, unreadCount: 3 });
    await user.tab();
    expect(feedLink()).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "My Feed · 3 unread",
    );
  });

  it("shows no tooltips while expanded", async () => {
    const user = userEvent.setup();
    renderNav({ unreadCount: 3 });
    await user.tab();
    expect(feedLink()).toHaveFocus();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(screen.queryByTestId("unread-dot")).not.toBeInTheDocument();
  });
});
