import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HomeTabs } from "@/components/home/home-tabs";
import { useFeedUnreadCount } from "@/hooks/use-feed-unread-count";

let search = "";
jest.mock("next/navigation", () => ({
  usePathname: () => "/home",
  useSearchParams: () => new URLSearchParams(search),
}));
jest.mock("@/hooks/use-feed-unread-count", () => ({
  useFeedUnreadCount: jest.fn(),
}));

const show = () =>
  render(
    <HomeTabs
      userId={7}
      forYou={<p>picks</p>}
      activity={<p>feed</p>}
      mentorChats={<p>chats</p>}
    />,
  );

beforeEach(() => {
  search = "";
  jest.mocked(useFeedUnreadCount).mockReturnValue(0);
});

describe("HomeTabs", () => {
  it("defaults to For you and keeps the other panels mounted", () => {
    show();
    expect(screen.getByRole("tab", { name: "For you" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("feed")).toBeInTheDocument();
    expect(screen.getByText("chats")).toBeInTheDocument();
  });

  it("selects the tab named by ?tab=", () => {
    search = "tab=activity&filters=a";
    show();
    expect(screen.getByRole("tab", { name: "Activity" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it.each([
    ["", "Mentor chats", "/home?tab=mentor-chats"],
    ["filters=a", "Activity", "/home?filters=a&tab=activity"],
    ["tab=activity&filters=a", "For you", "/home?filters=a"],
  ])("click from ?%s on %s rewrites the URL", async (from, name, url) => {
    search = from;
    const spy = jest.spyOn(window.history, "replaceState");
    show();
    await userEvent.click(screen.getByRole("tab", { name }));
    expect(spy).toHaveBeenCalledWith(null, "", url);
    spy.mockRestore();
  });

  it("shows the unread count on Activity only", () => {
    jest.mocked(useFeedUnreadCount).mockReturnValue(4);
    show();
    expect(screen.getByRole("tab", { name: /4 unread/ })).toHaveTextContent(
      "Activity",
    );
    expect(screen.getByRole("tab", { name: "For you" })).toBeInTheDocument();
    expect(useFeedUnreadCount).toHaveBeenCalledWith(7);
  });
});
