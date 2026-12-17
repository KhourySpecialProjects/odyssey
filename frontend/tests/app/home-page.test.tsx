import { ReactElement } from "react";
import FeedPage from "@/app/(general)/home/page";
import { HomeHero } from "@/components/home/home-hero";
import { HeroSkeleton } from "@/components/home/hero-skeleton";
import { HomeTabs } from "@/components/home/home-tabs";
import { MentorChatsSkeleton } from "@/components/home/mentor-chats-skeleton";
import { MentorChatsPanel } from "@/components/home/mentor-chats-panel";
import { FeedCenterContent } from "@/components/feed/feed-center-content";
import { ActivityRecommendations } from "@/components/recommendations/activity-recommendations";
import { getHomeHero } from "@/lib/home/get-home-hero";
import { getCurrentUser } from "@/lib/auth/session";
import { getRecommendations } from "@/lib/recommendations";
import { getCachedUserSocial } from "@/lib/requests/cached";
import { fetchAnnouncements } from "@/lib/requests/feed";

jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => "not-found"),
  redirect: jest.fn(),
}));

jest.mock("@/components/home/home-hero", () => ({
  HomeHero: jest.fn(() => null),
}));

jest.mock("@/components/feed/feed-center-content", () => ({
  FeedCenterContent: jest.fn(() => null),
}));

jest.mock("@/components/home/home-tabs", () => ({
  HomeTabs: jest.fn(() => null),
}));

jest.mock("@/components/home/mentor-chats-panel", () => ({
  MentorChatsPanel: jest.fn(() => null),
}));

jest.mock("@/lib/home/get-home-hero", () => ({ getHomeHero: jest.fn() }));

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/lib/requests/cached", () => ({
  getCachedUserSocial: jest.fn(),
}));

jest.mock("@/lib/requests/feed", () => ({
  fetchAnnouncements: jest.fn(),
}));

jest.mock("@/lib/recommendations", () => ({
  getRecommendations: jest.fn(),
}));

jest.mock("@/components/recommendations/activity-recommendations", () => ({
  ActivityRecommendations: jest.fn(() => null),
  ActivityRecommendationsSkeleton: jest.fn(() => null),
}));

const authUser = { id: 5, email: "a@b.edu", friendships: [] };
const feedPage = {
  data: [{ id: 1, type: "droplet", content: "x", firstCreated: new Date() }],
  pagination: { page: 1, pageSize: 25, pageCount: 1, total: 1 },
};

type Props = Record<string, unknown>;
type Slot = ReactElement<{
  fallback: ReactElement<Props>;
  children: ReactElement<Props>;
}>;

const stream = async (slot: Slot) => {
  const child = slot.props.children;
  return (await (child.type as (props: Props) => Promise<ReactElement>)(
    child.props,
  )) as ReactElement<Props>;
};

type TabsProps = {
  userId: number;
  forYou: Slot;
  activity: Slot;
  mentorChats: Slot;
};

/** Renders the page, then what streams into each tab panel's <Suspense>. */
async function renderPage(search: Record<string, string | string[]> = {}) {
  const page = (await FeedPage({
    searchParams: Promise.resolve(search),
  })) as ReactElement<{ children: [Slot, ReactElement<TabsProps>] }>;
  const [heroSlot, tabs] = page.props.children;
  const { forYou, activity, mentorChats } = tabs.props;
  return {
    shell: page,
    heroSlot,
    tabs,
    chatsSlot: mentorChats,
    feedSlot: activity,
    streamed: await stream(activity),
    strip: await stream(forYou),
  };
}

describe("Activity feed page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getCurrentUser).mockResolvedValue({
      id: 5,
      email: "a@b.edu",
    } as never);
    jest.mocked(getCachedUserSocial).mockResolvedValue(authUser as never);
    jest.mocked(fetchAnnouncements).mockResolvedValue(feedPage as never);
    jest.mocked(getRecommendations).mockResolvedValue([]);
  });

  it("streams the student's picks into the strip above the feed", async () => {
    const picks = [{ droplet: { id: 9 } }];
    jest.mocked(getRecommendations).mockResolvedValue(picks as never);

    const { strip } = await renderPage();

    expect(getRecommendations).toHaveBeenCalledWith(5, {
      surface: "activity",
      limit: 12,
    });
    expect(strip.type).toBe(ActivityRecommendations);
    expect(strip.props.initialPicks).toBe(picks);
  });

  it("streams the hero above the picks behind a skeleton, without waiting on it", async () => {
    const { heroSlot } = await renderPage();

    expect(heroSlot.props.fallback.type).toBe(HeroSkeleton);
    expect(heroSlot.props.children.type).toBe(HomeHero);
    expect(heroSlot.props.children.props).toEqual({ userId: 5 });
  });

  it("server-renders page 1 of the unread feed as initial data", async () => {
    const { feedSlot: page, streamed } = await renderPage();

    // Identity is resolved inside the action; no user is passed
    expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
    expect(fetchAnnouncements).toHaveBeenCalledWith(
      1,
      ["droplet", "playlist", "group", "system", "friend", "kudos", "reminder"],
      { archived: false },
    );
    expect(streamed.type).toBe(FeedCenterContent);
    expect(streamed.props).toEqual({
      authUser,
      initialFeed: {
        roles: [
          "droplet",
          "playlist",
          "group",
          "system",
          "friend",
          "kudos",
          "reminder",
        ],
        page: feedPage,
      },
    });
    // The shell streams first without fetching client-side
    expect(page.props.fallback.type).toBe(FeedCenterContent);
    expect(page.props.fallback.props).toEqual({ authUser, pending: true });
  });

  it("puts the picks, feed and Mentor chats into the tabs", async () => {
    const { shell, tabs } = await renderPage();

    expect(shell.props).toMatchObject({ className: "flex h-full flex-col" });
    expect(tabs.type).toBe(HomeTabs);
    expect(tabs.props.userId).toBe(5);
  });

  it("shows a skeleton while the Mentor chats load", async () => {
    const { chatsSlot } = await renderPage();

    expect(chatsSlot.props.fallback.type).toBe(MentorChatsSkeleton);
  });

  it("hands the panel the hero read unawaited so chats don't wait on it", async () => {
    jest.mocked(getHomeHero).mockReturnValue(new Promise(() => {}));

    const { chatsSlot } = await renderPage();
    const Chats = chatsSlot.props.children.type as (p: unknown) => unknown;
    const panel = Chats(chatsSlot.props.children.props) as ReactElement<{
      askHref: unknown;
    }>;

    expect(panel).not.toBeInstanceOf(Promise);
    expect(panel.props.askHref).toBeInstanceOf(Promise);
  });

  it.each([
    [{ kind: "droplet", href: "/d/git/branching" }, "/d/git/branching"],
    [
      { kind: "voyage", stats: { continueTarget: { href: "/d/beta" } } },
      "/d/beta",
    ],
    [{ kind: "suggested" }, "/explore"],
    [null, "/explore"],
  ])("points the Ask box at %j -> %s", async (hero, href) => {
    jest.mocked(getHomeHero).mockResolvedValue(hero as never);

    const { chatsSlot } = await renderPage();
    const panel = await stream(chatsSlot);

    expect(getHomeHero).toHaveBeenCalledWith(5);
    expect(panel.type).toBe(MentorChatsPanel);
    expect(await panel.props.askHref).toBe(href);
  });

  it("fetches for the URL's filters", async () => {
    const { streamed } = await renderPage({ filters: "friend.kudos" });

    expect(fetchAnnouncements).toHaveBeenCalledWith(1, ["friend", "kudos"], {
      archived: false,
    });
    expect((streamed.props.initialFeed as { roles: string[] }).roles).toEqual([
      "friend",
      "kudos",
    ]);
  });

  it("starts the feed fetch before the social graph resolves", async () => {
    jest
      .mocked(getCachedUserSocial)
      .mockReturnValue(new Promise(() => {}) as never);

    void FeedPage({ searchParams: Promise.resolve({}) });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(getCachedUserSocial).toHaveBeenCalled();
    expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
  });

  it("skips the fetch when every filter is off", async () => {
    const { streamed } = await renderPage({ filters: "" });

    expect(fetchAnnouncements).not.toHaveBeenCalled();
    expect(streamed.props.initialFeed).toBeUndefined();
  });

  it("leaves the fetch to the client when the server fetch fails", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation();
    jest.mocked(fetchAnnouncements).mockRejectedValue(new Error("boom"));

    const { streamed } = await renderPage();

    expect(streamed.props.initialFeed).toBeUndefined();
    expect(consoleSpy).toHaveBeenCalledWith(
      "Error prefetching feed:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  it("returns notFound without a signed-in user", async () => {
    jest.mocked(getCurrentUser).mockResolvedValue(undefined);

    const result = await FeedPage({ searchParams: Promise.resolve({}) });

    expect(result).toBe("not-found");
    expect(fetchAnnouncements).not.toHaveBeenCalled();
  });
});
