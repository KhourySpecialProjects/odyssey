import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { FeedClient } from "@/components/feed/feed-client";
import { AnnouncementType, Announcement, AuthorizedUser } from "@/types";
import {
  fetchAnnouncements,
  getUnreadAnnouncementCount,
  markAnnouncementRead,
  markAnnouncementUnread,
} from "@/lib/requests/feed";
import {
  checkMyReminder,
  muteReminder,
  snoozeReminder,
  undoReminder,
} from "@/lib/requests/reminders";
import {
  FEED_CHANGED_EVENT,
  useFeedUnreadStore,
} from "@/stores/feed-unread-store";
import { toast } from "sonner";
import { useStreakStore } from "@/stores/streak-store";
import { makeReminderAnnouncement } from "@/testing/mocks/reminderMock";
import { makeStreak } from "@/testing/mocks/streakMock";

jest.mock("@/lib/requests/feed", () => ({
  fetchAnnouncements: jest.fn(),
  getUnreadAnnouncementCount: jest.fn(),
  markAnnouncementRead: jest.fn(),
  markAnnouncementUnread: jest.fn(),
}));

jest.mock("@/lib/requests/reminders", () => ({
  checkMyReminder: jest.fn(),
  snoozeReminder: jest.fn(),
  muteReminder: jest.fn(),
  undoReminder: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

describe("FeedClient", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (fetchAnnouncements as jest.Mock).mockReset();
    (fetchAnnouncements as jest.Mock).mockResolvedValue(mockPage([]));
    (getUnreadAnnouncementCount as jest.Mock).mockResolvedValue(0);
    (checkMyReminder as jest.Mock).mockReset();
    (checkMyReminder as jest.Mock).mockResolvedValue({
      ok: true,
      error: null,
      data: { raised: false },
    });
    useFeedUnreadStore.setState({ serverCount: null, feedCount: null });
    jest.useRealTimers();
    jest.spyOn(console, "error").mockRestore();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  const mockAuthUser: AuthorizedUser = {
    id: 1,
    email: "test@test.com",
    roles: [],
    isEnabled: true,
    isPublic: false,
    linkedin: "",
    github: "",
    website: "",
    firstTime: false,
    firstName: "",
    lastName: "",
    bio: "",
    friendships: [],
    sent_requests: [],
    received_requests: [],
    profilePhoto: "",
    blocked: [],
    was_blocked: [],
    timeZone: "America/New_York",
    groups: [],
  };

  const generateMockAnnouncements = (
    count: number,
    startId = 0,
  ): Announcement[] => {
    return Array.from({ length: count }, (_, i) => ({
      id: startId + i,
      type: "droplet" as AnnouncementType,
      content: `Announcement ${startId + i}`,
      firstCreated: new Date(),
    }));
  };

  const mockPage = (
    announcements: Announcement[],
    pageCount = 1,
    page = 1,
  ) => ({
    data: announcements,
    pagination: { page, pageSize: 25, pageCount, total: announcements.length },
  });

  it("renders initial loading state as skeleton rows (ODY-1031)", () => {
    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);
    const loading = screen.getByTestId("feed-loading");
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(loading.querySelectorAll("li")).toHaveLength(3);
  });

  it("loads and displays initial announcements", async () => {
    const mockInitialAnnouncements = generateMockAnnouncements(20);
    (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(
      mockPage(mockInitialAnnouncements),
    );

    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);

    // No user is sent: the action resolves the viewer from the session
    expect(fetchAnnouncements).toHaveBeenCalledWith(1, ["droplet"], {
      archived: false,
    });
    expect(await screen.findByText("Announcement 0")).toBeInTheDocument();
  });

  it("refetches list and count when the header panel changes read state", async () => {
    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);
    await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(1));

    act(() => {
      window.dispatchEvent(new Event(FEED_CHANGED_EVENT));
    });

    await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(2));
    // A second count, not just the one from mounting with these filters
    await waitFor(() =>
      expect(getUnreadAnnouncementCount).toHaveBeenCalledTimes(2),
    );
    expect(getUnreadAnnouncementCount).toHaveBeenLastCalledWith(["droplet"]);
  });

  it("loads next page when page changes", async () => {
    const mockInitialAnnouncements = generateMockAnnouncements(20);
    const mockNextAnnouncements = generateMockAnnouncements(10, 20);

    (fetchAnnouncements as jest.Mock)
      .mockResolvedValueOnce(mockPage(mockInitialAnnouncements, 2, 1))
      .mockResolvedValueOnce(mockPage(mockNextAnnouncements, 2, 2));

    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);

    fireEvent.click(await screen.findByText("Next ›"));

    expect(await screen.findByText("Announcement 20")).toBeInTheDocument();
    expect(fetchAnnouncements).toHaveBeenCalledTimes(2);
    expect(fetchAnnouncements).toHaveBeenLastCalledWith(2, ["droplet"], {
      archived: false,
    });
  });

  it("does not show pagination when on a single page", async () => {
    const mockInitialAnnouncements = generateMockAnnouncements(10);

    (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(
      mockPage(mockInitialAnnouncements, 1),
    );

    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);

    await waitFor(() => {
      expect(screen.queryByText(/prev/i)).not.toBeInTheDocument();
    });
  });

  it("filters announcements based on selected roles", async () => {
    const mixedAnnouncements = [
      {
        id: 1,
        type: "droplet" as AnnouncementType,
        content: "Droplet Announcement",
        firstCreated: new Date(),
      },
      {
        id: 2,
        type: "playlist" as AnnouncementType,
        content: "Playlist Announcement",
        firstCreated: new Date(),
      },
    ];

    (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(
      mockPage(mixedAnnouncements),
    );

    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);

    // await waitFor(() => {
    //   expect(screen.getByText("Droplet Announcement")).toBeInTheDocument();
    //   expect(
    //     screen.queryByText("Playlist Announcement"),
    //   ).not.toBeInTheDocument();
    // });
  });

  it("handles fetch errors gracefully and shows no announcements", async () => {
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    (fetchAnnouncements as jest.Mock).mockRejectedValueOnce(
      new Error("Failed to fetch"),
    );

    render(<FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error loading initial announcements:",
        expect.any(Error),
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    expect(screen.getByText("You're all caught up")).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  describe("with server-rendered initial data", () => {
    const initialFeed = (roles: AnnouncementType[] = ["droplet"]) => ({
      roles,
      page: mockPage(generateMockAnnouncements(25), 3),
    });

    it("renders the initial page without fetching on mount", async () => {
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      expect(screen.getByText("Announcement 0")).toBeInTheDocument();
      expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument();
      expect(screen.getByText("1 of 3")).toBeInTheDocument();
      await act(async () => {});
      expect(fetchAnnouncements).not.toHaveBeenCalled();
    });

    it("fetches when the initial data was for different filters", async () => {
      (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(mockPage([]));

      render(
        <FeedClient
          selectedRoles={["droplet", "friend"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed(["droplet"])}
        />,
      );

      await waitFor(() =>
        expect(fetchAnnouncements).toHaveBeenCalledWith(
          1,
          ["droplet", "friend"],
          { archived: false },
        ),
      );
    });

    it("does not refetch on re-render with an equal roles array or new authUser", async () => {
      const { rerender } = render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      rerender(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={{ ...mockAuthUser }}
          initialFeed={initialFeed()}
        />,
      );
      await act(async () => {});

      expect(fetchAnnouncements).not.toHaveBeenCalled();
      expect(screen.getByText("Announcement 0")).toBeInTheDocument();
    });

    it("fetches the next page on pagination", async () => {
      (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(
        mockPage(generateMockAnnouncements(25, 25), 3, 2),
      );
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      fireEvent.click(screen.getByText("Next ›"));

      expect(await screen.findByText("Announcement 25")).toBeInTheDocument();
      expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
      expect(fetchAnnouncements).toHaveBeenCalledWith(2, ["droplet"], {
        archived: false,
      });
    });

    it("fetches page 1 of the Read tab when switching tabs", async () => {
      (fetchAnnouncements as jest.Mock)
        .mockResolvedValueOnce(mockPage(generateMockAnnouncements(25, 25), 3))
        .mockResolvedValueOnce(mockPage(generateMockAnnouncements(2, 100)));
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );
      fireEvent.click(screen.getByText("Next ›"));
      await screen.findByText("Announcement 25");

      fireEvent.mouseDown(screen.getByRole("tab", { name: "Read" }));

      expect(await screen.findByText("Announcement 100")).toBeInTheDocument();
      // One fetch for the tab change (page reset to 1), not one per state change
      expect(fetchAnnouncements).toHaveBeenCalledTimes(2);
      expect(fetchAnnouncements).toHaveBeenLastCalledWith(1, ["droplet"], {
        archived: true,
      });
      expect(
        screen.getAllByRole("button", { name: "Mark as unread" }),
      ).toHaveLength(2);
    });

    it("fetches page 1 once when the role filter changes", async () => {
      (fetchAnnouncements as jest.Mock)
        .mockResolvedValueOnce(mockPage(generateMockAnnouncements(25, 25), 3))
        .mockResolvedValueOnce(mockPage(generateMockAnnouncements(1, 200)));
      const { rerender } = render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );
      fireEvent.click(screen.getByText("Next ›"));
      await screen.findByText("Announcement 25");

      rerender(
        <FeedClient
          selectedRoles={["droplet", "kudos"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      expect(await screen.findByText("Announcement 200")).toBeInTheDocument();
      expect(fetchAnnouncements).toHaveBeenCalledTimes(2);
      expect(fetchAnnouncements).toHaveBeenLastCalledWith(
        1,
        ["droplet", "kudos"],
        { archived: false },
      );
    });

    it("shows the empty state without fetching when no roles are selected", async () => {
      render(<FeedClient selectedRoles={[]} authUser={mockAuthUser} />);

      expect(screen.getByText("No types selected")).toBeInTheDocument();
      expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument();
      await act(async () => {});
      expect(fetchAnnouncements).not.toHaveBeenCalled();
    });

    it("shows the learner's streak card even with no announcements", async () => {
      useStreakStore.setState({
        streak: makeStreak({ current: 24, litToday: true }),
      });
      render(<FeedClient selectedRoles={[]} authUser={mockAuthUser} />);

      expect(screen.getByText(/unlocked Spilling Sack!/)).toBeInTheDocument();
      expect(
        screen.queryByText("You're all caught up"),
      ).not.toBeInTheDocument();
      useStreakStore.setState({ streak: null });
      localStorage.clear();
    });

    it("mark read removes the item right away and quietly re-syncs the page", async () => {
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: true,
      });
      let resolveRefresh: (value: unknown) => void = () => {};
      (fetchAnnouncements as jest.Mock).mockReturnValueOnce(
        new Promise((resolve) => {
          resolveRefresh = resolve;
        }),
      );
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );

      expect(screen.queryByText("Announcement 0")).not.toBeInTheDocument();
      await waitFor(() => expect(markAnnouncementRead).toHaveBeenCalledWith(0));
      await waitFor(() =>
        expect(fetchAnnouncements).toHaveBeenCalledWith(1, ["droplet"], {
          archived: false,
        }),
      );
      // Background refresh: the remaining list stays up, no spinner
      expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument();
      expect(screen.getByText("Announcement 1")).toBeInTheDocument();

      // The next page's first item moves up into this page
      await act(async () => {
        resolveRefresh(
          mockPage(
            [
              ...generateMockAnnouncements(24, 1),
              ...generateMockAnnouncements(1, 25),
            ],
            2,
          ),
        );
      });
      expect(screen.getByText("Announcement 25")).toBeInTheDocument();
      expect(screen.getByText("1 of 2")).toBeInTheDocument();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it("drops a refresh that started before a later mark read", async () => {
      (markAnnouncementRead as jest.Mock).mockResolvedValue({ success: true });
      let resolveFirst: (value: unknown) => void = () => {};
      (fetchAnnouncements as jest.Mock)
        .mockReturnValueOnce(
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
        )
        .mockResolvedValueOnce(mockPage(generateMockAnnouncements(23, 2), 1));
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );
      await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(1));
      // Second mark while the first refresh is still in flight
      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );
      await act(async () => {
        // Stale: still contains item 1
        resolveFirst(mockPage(generateMockAnnouncements(24, 1), 1));
      });
      expect(screen.queryByText("Announcement 1")).not.toBeInTheDocument();

      await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(2));
      expect(await screen.findByText("Announcement 24")).toBeInTheDocument();
      expect(screen.queryByText("Announcement 1")).not.toBeInTheDocument();
    });

    it("restores the list with a spinner refetch when mark read fails", async () => {
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: false,
      });
      let resolveRefetch: (value: unknown) => void = () => {};
      (fetchAnnouncements as jest.Mock).mockReturnValueOnce(
        new Promise((resolve) => {
          resolveRefetch = resolve;
        }),
      );
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );

      expect(await screen.findByTestId("feed-loading")).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith("Failed to mark as read");
      expect(fetchAnnouncements).toHaveBeenCalledWith(1, ["droplet"], {
        archived: false,
      });
      await act(async () => {
        resolveRefetch(mockPage(generateMockAnnouncements(25), 3));
      });
      expect(screen.getByText("Announcement 0")).toBeInTheDocument();
    });

    it("shows the server's error message in the toast", async () => {
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: false,
        error: "Announcement not found",
      });
      (fetchAnnouncements as jest.Mock).mockResolvedValue(
        mockPage(generateMockAnnouncements(25), 3),
      );
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Announcement not found"),
      );
    });

    it("moves back a page when a refresh finds the current page emptied", async () => {
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: true,
      });
      (fetchAnnouncements as jest.Mock)
        .mockResolvedValueOnce(
          mockPage(generateMockAnnouncements(25, 25), 3, 2),
        )
        .mockResolvedValueOnce(mockPage(generateMockAnnouncements(1, 50), 3, 3))
        // Refresh after marking the only item on page 3 read
        .mockResolvedValueOnce(mockPage([], 2, 3))
        .mockResolvedValueOnce(
          mockPage(generateMockAnnouncements(25, 25), 2, 2),
        );
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );
      fireEvent.click(screen.getByText("Next ›"));
      await screen.findByText("Announcement 25");
      fireEvent.click(screen.getByText("Next ›"));
      await screen.findByText("Announcement 50");

      fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));

      expect(await screen.findByText("2 of 2")).toBeInTheDocument();
      expect(await screen.findByText("Announcement 25")).toBeInTheDocument();
      expect(fetchAnnouncements).toHaveBeenCalledTimes(4);
      expect(fetchAnnouncements).toHaveBeenLastCalledWith(2, ["droplet"], {
        archived: false,
      });
    });

    it("quietly refetches when the friend list changes", async () => {
      (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(
        mockPage(generateMockAnnouncements(3, 300)),
      );
      const { rerender } = render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={initialFeed()}
        />,
      );

      rerender(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={{
            ...mockAuthUser,
            friendships: [
              {
                authorized_users: [mockAuthUser, { ...mockAuthUser, id: 2 }],
              },
            ],
          }}
          initialFeed={initialFeed()}
        />,
      );

      expect(await screen.findByText("Announcement 300")).toBeInTheDocument();
      expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
    });
  });

  describe("unread badge count", () => {
    const seededFeed = () => ({
      roles: ["droplet"] as AnnouncementType[],
      page: mockPage(generateMockAnnouncements(2), 1),
    });
    const renderFeed = () =>
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={seededFeed()}
        />,
      );
    const feedCount = () => useFeedUnreadStore.getState().feedCount;

    beforeEach(() => useFeedUnreadStore.setState({ serverCount: 5 }));

    it("shows the badge's count on the Unread tab, the streak included (ODY-1031)", async () => {
      const unreadTab = () => screen.getByRole("tab", { name: /^Unread/ });
      (getUnreadAnnouncementCount as jest.Mock).mockResolvedValue(2);
      renderFeed();
      await waitFor(() =>
        expect(within(unreadTab()).getByText("2")).toBeVisible(),
      );

      useStreakStore.setState({
        streak: makeStreak({ current: 24, litToday: true }),
      });
      await waitFor(() =>
        expect(within(unreadTab()).getByText("3")).toBeVisible(),
      );
      useStreakStore.setState({ streak: null });

      act(() => useFeedUnreadStore.getState().setFeedCount(0));
      expect(within(unreadTab()).queryByText("0")).not.toBeInTheDocument();
    });

    it("counts the selected filters, and goes back to the layout's count on unmount", async () => {
      (getUnreadAnnouncementCount as jest.Mock).mockResolvedValue(2);
      const { unmount } = renderFeed();

      await waitFor(() => expect(feedCount()).toBe(2));
      expect(getUnreadAnnouncementCount).toHaveBeenCalledWith(["droplet"]);
      unmount();
      expect(feedCount()).toBeNull();
    });

    it("leaves the badge alone when a mark read fails after unmount", async () => {
      (getUnreadAnnouncementCount as jest.Mock).mockResolvedValue(2);
      let finish: (r: { success: boolean }) => void = () => {};
      (markAnnouncementRead as jest.Mock).mockReturnValueOnce(
        new Promise((resolve) => (finish = resolve)),
      );
      const { unmount } = renderFeed();
      await waitFor(() => expect(feedCount()).toBe(2));

      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );
      unmount();
      await act(async () => finish({ success: false }));

      expect(feedCount()).toBeNull();
    });

    it("drops by one on mark read, and puts it back when that fails", async () => {
      (getUnreadAnnouncementCount as jest.Mock).mockResolvedValue(2);
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: false,
      });
      renderFeed();
      await waitFor(() => expect(feedCount()).toBe(2));
      // Hold the post-action recount so the optimistic value is visible
      (getUnreadAnnouncementCount as jest.Mock).mockReturnValue(
        new Promise(() => {}),
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );
      expect(feedCount()).toBe(1);
      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(feedCount()).toBe(2);
    });

    const recount = getUnreadAnnouncementCount as jest.Mock;
    const markReadClick = () =>
      fireEvent.click(
        screen.getAllByRole("button", { name: "Mark as read" })[0],
      );

    it("drops by one on mark read, then the recount's value wins", async () => {
      recount.mockResolvedValue(2);
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: true,
      });
      renderFeed();
      await waitFor(() => expect(feedCount()).toBe(2));
      recount.mockResolvedValue(9);

      markReadClick();
      expect(feedCount()).toBe(1);
      await waitFor(() => expect(feedCount()).toBe(9));
    });

    it("leaves the count alone when the recount fails (null)", async () => {
      recount.mockResolvedValue(2);
      renderFeed();
      await waitFor(() => expect(feedCount()).toBe(2));
      recount.mockResolvedValue(null);
      (markAnnouncementRead as jest.Mock).mockResolvedValueOnce({
        success: true,
      });

      markReadClick();
      await waitFor(() => expect(recount).toHaveBeenCalledTimes(2));
      await act(async () => {});
      expect(feedCount()).toBe(1);
    });

    it("adds one on mark unread from the Read tab, from the filtered count", async () => {
      recount.mockResolvedValue(3);
      (fetchAnnouncements as jest.Mock).mockResolvedValue(
        mockPage(generateMockAnnouncements(2, 100)),
      );
      (markAnnouncementUnread as jest.Mock).mockResolvedValueOnce({
        success: true,
      });
      renderFeed();
      // Switch tabs before the filtered count lands: it must still arrive
      fireEvent.mouseDown(screen.getByRole("tab", { name: "Read" }));
      await waitFor(() => expect(feedCount()).toBe(3));
      recount.mockReturnValue(new Promise(() => {}));

      fireEvent.click(
        (await screen.findAllByRole("button", { name: "Mark as unread" }))[0],
      );
      expect(feedCount()).toBe(4);
    });

    it("counts a global broadcast, and rolls back when marking fails", async () => {
      (getUnreadAnnouncementCount as jest.Mock).mockResolvedValue(2);
      let fail!: (r: { success: boolean }) => void;
      (markAnnouncementRead as jest.Mock).mockReturnValueOnce(
        new Promise((resolve) => (fail = resolve)),
      );
      const broadcast = {
        ...generateMockAnnouncements(1)[0],
        type: "system" as AnnouncementType,
      };
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={{
            roles: ["droplet"],
            page: mockPage([broadcast], 1),
          }}
        />,
      );
      await waitFor(() => expect(feedCount()).toBe(2));

      fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
      expect(feedCount()).toBe(1);
      await act(async () => fail({ success: false }));
      expect(feedCount()).toBe(2);
    });
  });

  describe("reminder check (ODY-931)", () => {
    const renderLoaded = async (refresh?: Promise<unknown>) => {
      (fetchAnnouncements as jest.Mock).mockResolvedValueOnce(
        mockPage(generateMockAnnouncements(2)),
      );
      if (refresh)
        (fetchAnnouncements as jest.Mock).mockReturnValueOnce(refresh);
      const view = render(
        <FeedClient selectedRoles={["droplet"]} authUser={mockAuthUser} />,
      );
      expect(await screen.findByText("Announcement 0")).toBeInTheDocument();
      return view;
    };

    it("checks once per mount, when not pending", async () => {
      await renderLoaded();
      await waitFor(() => expect(checkMyReminder).toHaveBeenCalledTimes(1));
      expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
    });

    it("refetches silently and recounts the badge when a reminder is raised", async () => {
      (checkMyReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: { raised: true },
      });
      // The refetch never resolves, so the old list must stay on screen
      await renderLoaded(new Promise(() => {}));

      await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(2));
      expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument();
      expect(screen.getByText("Announcement 0")).toBeInTheDocument();
      await waitFor(() =>
        expect(getUnreadAnnouncementCount).toHaveBeenCalledTimes(2),
      );
    });

    it("on a seeded page, refetches silently once and recounts the badge", async () => {
      (checkMyReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: { raised: true },
      });
      // The refetch never resolves, so the seeded list must stay on screen
      (fetchAnnouncements as jest.Mock).mockReturnValueOnce(
        new Promise(() => {}),
      );
      render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={{
            roles: ["droplet"],
            page: mockPage(generateMockAnnouncements(2), 1),
          }}
        />,
      );

      await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(1));
      await act(async () => {});
      expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument();
      expect(screen.getByText("Announcement 0")).toBeInTheDocument();
      await waitFor(() =>
        expect(getUnreadAnnouncementCount).toHaveBeenCalledTimes(2),
      );
    });

    it.each([
      ["nothing raised", () => Promise.resolve({ data: { raised: false } })],
      ["a failed check", () => Promise.resolve({ ok: false, data: null })],
      ["a rejected check", () => Promise.reject(new Error("down"))],
    ])("changes nothing on %s", async (_, result) => {
      (checkMyReminder as jest.Mock).mockImplementation(result);
      await renderLoaded();
      await waitFor(() => expect(checkMyReminder).toHaveBeenCalledTimes(1));
      await act(async () => {});
      expect(fetchAnnouncements).toHaveBeenCalledTimes(1);
      expect(getUnreadAnnouncementCount).toHaveBeenCalledTimes(1);
    });
  });

  describe("Remind me later (ODY-932)", () => {
    const deferred = <T,>() => {
      let resolve!: (value: T) => void;
      const promise = new Promise<T>((r) => (resolve = r));
      return { promise, resolve };
    };
    const reminderCard = (id = 7) => makeReminderAnnouncement({ id });
    const feedCount = () => useFeedUnreadStore.getState().feedCount;
    const recount = getUnreadAnnouncementCount as jest.Mock;
    const toastCall = () => (toast.success as jest.Mock).mock.calls[0];
    const textOf = (node: React.ReactNode) =>
      renderToStaticMarkup(<>{node}</>)
        .replace(/<[^>]+>/g, "")
        .replace(/&#x27;/g, "'");

    const renderFeed = async (tab: "unread" | "read" | string[] = "unread") => {
      const ids = Array.isArray(tab) ? [7, 8] : [7];
      if (Array.isArray(tab)) tab = "unread";
      useFeedUnreadStore.setState({ serverCount: 5 });
      recount.mockResolvedValue(1);
      const view = render(
        <FeedClient
          selectedRoles={["droplet"]}
          authUser={mockAuthUser}
          initialFeed={{
            roles: ["droplet"],
            page: mockPage(ids.map((id) => reminderCard(id))),
          }}
        />,
      );
      await waitFor(() => expect(feedCount()).toBe(1));
      if (tab === "read") {
        (fetchAnnouncements as jest.Mock).mockResolvedValue(
          mockPage([reminderCard()]),
        );
        fireEvent.mouseDown(screen.getByRole("tab", { name: /^Read/ }));
        await screen.findByText("Git");
      }
      // Hold the recount so the optimistic value stays visible
      recount.mockReturnValue(new Promise(() => {}));
      return view;
    };
    const choose = async (name: string) => {
      fireEvent.keyDown(
        screen.getAllByRole("button", { name: "Remind me later" })[0],
        { key: "Enter" },
      );
      fireEvent.click(await screen.findByRole("menuitem", { name }));
      await act(async () => {});
    };

    it("snoozes: removes the card and drops the badge before the server answers, then toasts the date with Undo", async () => {
      const server = deferred<unknown>();
      (snoozeReminder as jest.Mock).mockReturnValue(server.promise);
      await renderFeed();

      await choose("In 3 days");

      expect(screen.queryByText("Git")).not.toBeInTheDocument();
      expect(feedCount()).toBe(0);
      expect(toast.success).not.toHaveBeenCalled();
      await act(async () => {
        server.resolve({
          ok: true,
          error: null,
          data: { until: "2026-11-16T05:00:00.000Z", dateLabel: "Mon, Nov 16" },
        });
      });
      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      expect(snoozeReminder).toHaveBeenCalledWith(7, "in_3_days");
      const [node, opts] = toastCall();
      expect(textOf(node)).toBe(
        "Got it. We'll remind you about Git on Mon, Nov 16.",
      );
      expect(opts.action.label).toBe("Undo");
    });

    it("stops: removes the card, drops the badge, mutes and toasts 30 days with Undo", async () => {
      (muteReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: null,
      });
      await renderFeed();

      await choose("Stop reminding me");

      expect(screen.queryByText("Git")).not.toBeInTheDocument();
      expect(feedCount()).toBe(0);
      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      expect(muteReminder).toHaveBeenCalledWith(7);
      const [node, opts] = toastCall();
      expect(textOf(node)).toBe(
        "Got it. We won't remind you about Git for 30 days.",
      );
      expect(opts.action.label).toBe("Undo");
    });

    it("Undo calls undoReminder, puts the badge back and refetches silently", async () => {
      (snoozeReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: { until: "x", dateLabel: "Mon, Nov 16" },
      });
      (undoReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: null,
      });
      await renderFeed();
      await choose("Tomorrow");
      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalled());
      (fetchAnnouncements as jest.Mock).mockReturnValue(new Promise(() => {}));
      const callsBefore = (fetchAnnouncements as jest.Mock).mock.calls.length;

      await act(async () => {
        await toastCall()[1].action.onClick();
      });

      expect(undoReminder).toHaveBeenCalledWith(7);
      expect(feedCount()).toBe(1);
      expect(fetchAnnouncements).toHaveBeenCalledTimes(callsBefore + 1);
      expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument();
    });

    it("does not touch the badge when Undo finishes after the feed unmounted", async () => {
      (snoozeReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: { until: "x", dateLabel: "Mon, Nov 16" },
      });
      const server = deferred<unknown>();
      (undoReminder as jest.Mock).mockReturnValue(server.promise);
      const view = await renderFeed();
      await choose("Tomorrow");
      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      let undo: Promise<void> = Promise.resolve();
      act(() => {
        undo = toastCall()[1].action.onClick();
      });
      view.unmount();
      useFeedUnreadStore.setState({ feedCount: null });

      await act(async () => {
        server.resolve({ ok: true, error: null, data: null });
        await undo;
      });

      expect(feedCount()).toBeNull();
    });

    it.each([
      ["resolves ok: false", () => Promise.resolve({ ok: false, error: "x" })],
      ["rejects", () => Promise.reject(new Error("network down"))],
    ])(
      "rolls the badge back, toasts an error and restores the card when the action %s",
      async (_name, outcome) => {
        (snoozeReminder as jest.Mock).mockImplementation(outcome);
        await renderFeed();

        await choose("Tomorrow");

        await waitFor(() =>
          expect(toast.error).toHaveBeenCalledWith(
            "Couldn't update this reminder",
          ),
        );
        expect(feedCount()).toBe(1);
        expect(toast.success).not.toHaveBeenCalled();
        await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalled());
        await waitFor(() =>
          expect(screen.queryByTestId("feed-loading")).not.toBeInTheDocument(),
        );
      },
    );

    it.each([
      ["resolves ok: false", () => Promise.resolve({ ok: false, error: "x" })],
      ["rejects", () => Promise.reject(new Error("network down"))],
    ])(
      "keeps the card on screen when the action %s and the refetch rejects",
      async (_name, outcome) => {
        (snoozeReminder as jest.Mock).mockImplementation(outcome);
        await renderFeed();
        (fetchAnnouncements as jest.Mock).mockRejectedValue(new Error("down"));

        await choose("Tomorrow");

        await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalled());
        await act(async () => {});
        expect(screen.getByText("Git")).toBeInTheDocument();
      },
    );

    it("leaves the badge alone when the action fails after unmount", async () => {
      const server = deferred<unknown>();
      (snoozeReminder as jest.Mock).mockReturnValue(server.promise);
      const view = await renderFeed();
      await choose("Tomorrow");
      view.unmount();
      useFeedUnreadStore.setState({ feedCount: null });

      await act(async () => {
        server.resolve({ ok: false, error: "x" });
      });

      expect(feedCount()).toBeNull();
    });

    it.each([
      ["resolves ok: false", () => Promise.resolve({ ok: false, error: "x" })],
      ["rejects", () => Promise.reject(new Error("network down"))],
    ])(
      "toasts an error, keeps the badge down and still refetches when Undo %s",
      async (_name, outcome) => {
        (snoozeReminder as jest.Mock).mockResolvedValue({
          ok: true,
          error: null,
          data: { until: "x", dateLabel: "Mon, Nov 16" },
        });
        (undoReminder as jest.Mock).mockImplementation(outcome);
        await renderFeed();
        await choose("Tomorrow");
        await waitFor(() => expect(toast.success).toHaveBeenCalled());
        await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalled());
        const callsBefore = (fetchAnnouncements as jest.Mock).mock.calls.length;

        await act(async () => {
          await toastCall()[1].action.onClick();
        });

        expect(toast.error).toHaveBeenCalledWith("Couldn't undo");
        expect(feedCount()).toBe(0);
        expect(fetchAnnouncements).toHaveBeenCalledTimes(callsBefore + 1);
      },
    );

    it("moves focus to the next card's first control after a selection", async () => {
      (snoozeReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: { until: "x", dateLabel: "Mon, Nov 16" },
      });
      await renderFeed(["a", "b"]);
      (fetchAnnouncements as jest.Mock).mockResolvedValue(
        mockPage([reminderCard(8)]),
      );

      await choose("Tomorrow");

      await waitFor(() =>
        expect(
          screen.getAllByRole("button", { name: "Mark as read" }),
        ).toHaveLength(1),
      );
      await waitFor(() =>
        expect(
          screen
            .getByRole("listitem")
            .querySelector<HTMLElement>("a[href], button:not(:disabled)"),
        ).toHaveFocus(),
      );
    });

    it("moves focus to the list when no card is left", async () => {
      (snoozeReminder as jest.Mock).mockResolvedValue({
        ok: true,
        error: null,
        data: { until: "x", dateLabel: "Mon, Nov 16" },
      });
      await renderFeed();

      await choose("Tomorrow");

      await waitFor(() =>
        expect(screen.getByRole("tabpanel").firstElementChild).toHaveFocus(),
      );
    });

    it("shows no Remind me later button on the Read tab", async () => {
      await renderFeed("read");

      expect(
        screen.queryByRole("button", { name: "Remind me later" }),
      ).not.toBeInTheDocument();
    });
  });

  it("does not fetch while pending (Suspense fallback)", async () => {
    render(
      <FeedClient
        selectedRoles={["droplet"]}
        authUser={mockAuthUser}
        pending
      />,
    );

    expect(screen.getByTestId("feed-loading")).toBeInTheDocument();
    await act(async () => {});
    expect(fetchAnnouncements).not.toHaveBeenCalled();
    expect(checkMyReminder).not.toHaveBeenCalled();
  });
});
