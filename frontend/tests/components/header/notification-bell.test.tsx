import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/header/notification-bell";
import { useFeedUnreadStore } from "@/stores/feed-unread-store";
import { useStreakStore } from "@/stores/streak-store";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));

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

    const link = screen.getByRole("link", { name });
    expect(link).toHaveAttribute("href", "/home");
    expect(link).toHaveTextContent(pill ?? "");
  });

  it("drops straight away when the live feed count changes", () => {
    useFeedUnreadStore.setState({ serverCount: 5 });
    render(<NotificationBell userId={7} />);

    act(() => useFeedUnreadStore.getState().adjustFeedCount(-1));

    expect(
      screen.getByRole("link", { name: "Notifications, 4 unread" }),
    ).toBeInTheDocument();
  });

  it("never writes to the store", () => {
    render(<NotificationBell userId={7} />);

    expect(useFeedUnreadStore.getState().serverCount).toBeNull();
  });

  it.each([
    ["/home", "page"],
    ["/home/droplets", null],
    ["/explore", null],
  ])("on %s has aria-current %s", (path, current) => {
    jest.mocked(usePathname).mockReturnValue(path);
    render(<NotificationBell userId={7} />);

    const link = screen.getByRole("link", { name: "Notifications" });
    if (current) {
      expect(link).toHaveAttribute("aria-current", current);
      expect(link).toHaveClass("bg-subtle");
    } else {
      expect(link).not.toHaveAttribute("aria-current");
      expect(link).not.toHaveClass("bg-subtle");
    }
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
