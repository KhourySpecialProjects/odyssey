import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/header/notification-bell";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";
import { fetchAnnouncements } from "@/lib/requests/feed";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));
jest.mock("@/lib/requests/feed", () => ({
  fetchAnnouncements: jest.fn(),
  markAnnouncementRead: jest.fn(),
}));
jest.mock("@/lib/requests/reminders", () => ({}));

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  useFeedUnreadStore.setState({
    serverCount: null,
    feedCount: null,
    streakReadKey: undefined,
  });
  useStreakStore.setState({ streak: null });
  jest.mocked(usePathname).mockReturnValue("/explore");
  jest.mocked(fetchAnnouncements).mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 25, pageCount: 1, total: 0 },
  });
});

describe("NotificationBell (ODY-1028)", () => {
  it.each([
    [0, null, "Notifications"],
    [3, "3", "Notifications, 3 unread"],
    [250, "99+", "Notifications, 250 unread"],
    [null, null, "Notifications"],
  ])("with the store at %s shows %s", (serverCount, pill, name) => {
    useFeedUnreadStore.setState({ serverCount });
    render(<NotificationBell userId={7} />);

    const bell = screen.getByRole("button", { name });
    expect(bell).toHaveTextContent(pill ?? "");
  });

  it("drops straight away when the live feed count changes", () => {
    useFeedUnreadStore.setState({ serverCount: 5 });
    render(<NotificationBell userId={7} />);

    act(() => useFeedUnreadStore.getState().adjustFeedCount(-1));

    expect(
      screen.getByRole("button", { name: "Notifications, 4 unread" }),
    ).toBeInTheDocument();
  });

  it("never writes to the store", () => {
    render(<NotificationBell userId={7} />);

    expect(useFeedUnreadStore.getState().serverCount).toBeNull();
  });

  it("opens a panel of unread notifications instead of navigating", async () => {
    render(<NotificationBell userId={7} />);

    const bell = screen.getByRole("button", { name: "Notifications" });
    await userEvent.click(bell);

    expect(bell).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View all activity" }),
    ).toHaveAttribute("href", "/home");
    expect(fetchAnnouncements).toHaveBeenCalledWith(1, expect.any(Array));
  });

  it("renders as a menu row that closes the menu, active on /home", async () => {
    jest.mocked(usePathname).mockReturnValue("/home");
    useFeedUnreadStore.setState({ serverCount: 3 });
    const onClick = jest.fn();
    render(<NotificationBell userId={7} variant="menu" onClick={onClick} />);

    const row = screen.getByRole("link", { name: "Notifications, 3 unread" });
    expect(row).toHaveTextContent("Notifications3");
    expect(row).toHaveAttribute("aria-current", "page");
    expect(row).toHaveClass("bg-accent-soft");
    await userEvent.click(row);
    expect(onClick).toHaveBeenCalled();
  });
});
