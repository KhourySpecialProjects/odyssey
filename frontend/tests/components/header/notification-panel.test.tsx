import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Announcement } from "@/types";
import {
  NotificationPanel,
  notificationHref,
  PANEL_LIMIT,
} from "@/components/header/notification-panel";
import {
  fetchAnnouncements,
  getUnreadAnnouncementCount,
  markAnnouncementRead,
} from "@/lib/requests/feed";
import { snoozeReminder, undoReminder } from "@/lib/requests/reminders";
import {
  FEED_CHANGED_EVENT,
  useFeedUnreadStore,
} from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";
import { makeReminderAnnouncement } from "@/testing/mocks/reminderMock";
import { toast } from "sonner";

jest.mock("@/lib/requests/feed", () => ({
  fetchAnnouncements: jest.fn(),
  getUnreadAnnouncementCount: jest.fn(),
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
    // Lower ids are newer
    firstCreated: new Date(Date.UTC(2026, 11, 20 - id)),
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
  jest.mocked(getUnreadAnnouncementCount).mockResolvedValue(5);
});

/** A promise this test settles by hand */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const rowTexts = () =>
  within(screen.getByRole("list", { name: "Unread notifications" }))
    .getAllByRole("link")
    .map((a) => a.textContent);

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
    jest
      .mocked(fetchAnnouncements)
      .mockResolvedValueOnce(page([post(1), post(2)]))
      .mockResolvedValueOnce(page([post(2)]));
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
    // Then re-reads the list from the server
    await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Droplet 1/)).not.toBeInTheDocument();
    window.removeEventListener(FEED_CHANGED_EVENT, changed);
  });

  it("backfills past the first page instead of claiming all caught up", async () => {
    const refetch = deferred<ReturnType<typeof page>>();
    jest
      .mocked(fetchAnnouncements)
      .mockResolvedValueOnce(page([post(1)], 2))
      .mockReturnValueOnce(refetch.promise);
    renderPanel();
    await screen.findByText(/Droplet 1/);

    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));

    await waitFor(() => expect(fetchAnnouncements).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("You're all caught up")).not.toBeInTheDocument();
    await act(async () => refetch.resolve(page([post(2)])));
    expect(screen.getByText(/Droplet 2/)).toBeInTheDocument();
  });

  it("restores failed rows newest first and recounts the bell from the server", async () => {
    const first = deferred<{ success: boolean }>();
    const second = deferred<{ success: boolean }>();
    jest
      .mocked(markAnnouncementRead)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    jest
      .mocked(fetchAnnouncements)
      .mockResolvedValueOnce(page([post(1), post(2)]));
    jest.mocked(fetchAnnouncements).mockRejectedValue(new Error("offline"));
    renderPanel();
    await screen.findByText(/Droplet 1/);

    fireEvent.click(screen.getAllByRole("button", { name: "Mark as read" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    await act(async () => first.resolve({ success: false }));
    await act(async () => second.resolve({ success: false }));

    expect(toast.error).toHaveBeenCalledTimes(2);
    // A failed refresh keeps the restored list
    expect(rowTexts()).toEqual([
      "Droplet 1 has been updated",
      "Droplet 2 has been updated",
    ]);
    await waitFor(() =>
      expect(useFeedUnreadStore.getState().serverCount).toBe(5),
    );
  });

  it("moves keyboard focus to the next row before removing one", async () => {
    renderPanel();
    await screen.findByText(/Droplet 1/);
    const check = screen.getAllByRole("button", { name: "Mark as read" })[0];
    check.focus();

    fireEvent.click(check);

    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: /Droplet 2/ }),
    );
  });

  it("reloads its list and recounts the bell after Undo", async () => {
    jest
      .mocked(fetchAnnouncements)
      .mockResolvedValue(page([makeReminderAnnouncement({ id: 1 })]));
    jest.mocked(snoozeReminder).mockResolvedValue({
      ok: true,
      error: null,
      data: { until: "x", dateLabel: "Mon, Nov 16" },
    } as never);
    jest
      .mocked(undoReminder)
      .mockResolvedValue({ ok: true, error: null, data: null } as never);
    renderPanel();

    await userEvent.click(
      await screen.findByRole("button", { name: "Remind me later" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Tomorrow" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const calls = jest.mocked(fetchAnnouncements).mock.calls.length;
    const { action } = jest.mocked(toast.success).mock.calls[0][1] as {
      action: { onClick: () => Promise<void> };
    };
    await act(() => action.onClick());

    expect(undoReminder).toHaveBeenCalledWith(1);
    expect(fetchAnnouncements).toHaveBeenCalledTimes(calls + 1);
    expect(getUnreadAnnouncementCount).toHaveBeenCalled();
    expect(
      await screen.findByText("Pick up Git where you left off."),
    ).toBeInTheDocument();
  });

  it("shows the empty state, and a retry after a failed load", async () => {
    jest.mocked(fetchAnnouncements).mockRejectedValueOnce(new Error("x"));
    jest.mocked(fetchAnnouncements).mockResolvedValueOnce(page([]));
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
  });
});
