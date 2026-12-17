import { render, screen } from "@testing-library/react";
import { FriendsCard } from "@/components/home/friends-card";
import type { AuthorizedUser } from "@/types";

jest.mock("@/components/friends/friend-request-feed-block", () => ({
  FriendRequestFeedBlock: () => <div>request</div>,
}));

const friend = (id: number) => ({
  id,
  firstName: `F${id}`,
  lastName: "L",
  email: `f${id}@northeastern.edu`,
});
const user = (overrides: Partial<AuthorizedUser> = {}) =>
  ({ id: 1, ...overrides }) as AuthorizedUser;

describe("FriendsCard", () => {
  it("shows the empty state and a Find friends link", () => {
    render(<FriendsCard authUser={user()} />);
    expect(screen.getByText(/No friends yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find friends" })).toHaveAttribute(
      "href",
      "/settings/friends?tab=suggestions",
    );
  });

  it("lists 10 friends, links to the rest and shows 3 requests", () => {
    const friends = Array.from({ length: 12 }, (_, i) => friend(i + 2));
    render(
      <FriendsCard
        authUser={user({
          friendships: [{ authorized_users: friends }],
          received_requests: [10, 11, 12, 13].map(friend),
        } as never)}
      />,
    );
    expect(screen.getAllByRole("link", { name: /F\d+ L$/ })).toHaveLength(10);
    expect(screen.getByText("View all 12 friends")).toBeInTheDocument();
    expect(screen.getAllByText("request")).toHaveLength(3);
    expect(screen.getByText("View all 4 requests")).toBeInTheDocument();
  });
});
