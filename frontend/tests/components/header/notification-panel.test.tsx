import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Announcement } from "@/types";
import {
  NotificationPanel,
  notificationHref,
  PANEL_LIMIT,
} from "@/components/header/notification-panel";
import { fetchAnnouncements, markAnnouncementRead } from "@/lib/requests/feed";
import {
  FEED_CHANGED_EVENT,
  useFeedUnreadStore,
} from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";
import { makeReminderAnnouncement } from "@/testing/mocks/reminderMock";
import { toast } from "sonner";

jest.mock("@/lib/requests/feed", () => ({
  fetchAnnouncements: jest.fn(),
  markAnnouncementRead: jest.fn(),
}));
jest.mock("@/lib/requests/reminders", () => ({
  snoozeReminder: jest.fn(),
  muteReminder: jest.fn(),
  undoReminder: jest.fn(),
}));
jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const post = (id: number, over: Partial<Announcement> = {}) =>
  ({
    id,
    type: "droplet",
    content: `Droplet ${id} has been updated`,
    firstCreated: new Date(),
    droplet: { id, name: `D${id}`, slug: `d-${id}` },
    ...over,
  }) as Announcement;

const page = (data: Announcement[], total = data.length) => ({
  data,
  pagination: { page: 1, pageSize: 25, pageCount: 1, total },
});

const renderPanel = () =>
  render(<NotificationPanel userId={7} unreadCount={2} />);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  useFeedUnreadStore.setState({ serverCount: 2, feedCount: null });
  useStreakStore.setState({ streak: null });
  jest.mocked(fetchAnnouncements).mockResolvedValue(page([post(1), post(2)]));
  jest.mocked(markAnnouncementRead).mockResolvedValue({ success: true });
});

describe("NotificationPanel", () => {
  it.each([
    [post(1), "/d/d-1"],
    [post(1, { type: "playlist", playlist: { slug: "p" } as never }), "/p/p"],
    [post(1, { type: "group", group: { slug: "g" } as never }), "/g/g"],
    [post(1, { type: "system", droplet: undefined }), "/home"],
  ])("links %# to %s", (a, href) => {
    expect(notificationHref(a)).toBe(href);
  });

  it("lists unread rows and reminders, capped with a count of the rest", async () => {
    const many = Array.from({ length: PANEL_LIMIT + 2 }, (_, i) => post(i + 1));
    many[0] = makeReminderAnnouncement({ id: 1 });
    jest.mocked(fetchAnnouncements).mockResolvedValue(page(many, 30));
    renderPanel();

    expect(
      await screen.findByText("Pick up Git where you left off."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Resume" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(PANEL_LIMIT);
    expect(
      screen.getByRole("link", { name: "View all activity (20 more)" }),
    ).toHaveAttribute("href", "/home");
  });

  it.each([
    [
      "the check button",
      () => screen.getAllByRole("button", { name: "Mark as read" })[0],
    ],
    ["opening the row", () => screen.getByRole("link", { name: /Droplet 1/ })],
  ])("%s marks it read, lowers the bell and tells My Feed", async (_, el) => {
    const changed = jest.fn();
    window.addEventListener(FEED_CHANGED_EVENT, changed);
    renderPanel();
    await screen.findByText(/Droplet 1/);

    fireEvent.click(el());

    expect(markAnnouncementRead).toHaveBeenCalledWith(1);
    expect(screen.queryByText(/Droplet 1/)).not.toBeInTheDocument();
    expect(useFeedUnreadStore.getState()).toMatchObject({
      serverCount: 1,
      feedCount: null,
    });
    expect(changed).toHaveBeenCalled();
    window.removeEventListener(FEED_CHANGED_EVENT, changed);
  });

  it("puts the row back when marking read fails", async () => {
    jest.mocked(markAnnouncementRead).mockResolvedValue({ success: false });
    renderPanel();
    await screen.findByText(/Droplet 1/);

    fireEvent.click(screen.getAllByRole("button", { name: "Mark as read" })[0]);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByText(/Droplet 1/)).toBeInTheDocument();
    expect(useFeedUnreadStore.getState().serverCount).toBe(2);
  });

  it("shows the empty state, and a retry after a failed load", async () => {
    jest.mocked(fetchAnnouncements).mockRejectedValueOnce(new Error("x"));
    jest.mocked(fetchAnnouncements).mockResolvedValueOnce(page([]));
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
  });
});
