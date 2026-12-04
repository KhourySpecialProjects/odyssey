import { render, screen, waitFor } from "@testing-library/react";
import { getCompletedDropletsForUser } from "@/lib/requests/enrollment";
import { FriendCompletedDroplets } from "@/components/friends/friend-completed-droplets";
import { TimeZone } from "@/types";

jest.mock("@/lib/requests/enrollment", () => ({
  getCompletedDropletsForUser: jest.fn(() => Promise.resolve([])),
}));

jest.mock("@/components/friends/friend-completed-droplets-list", () => ({
  FriendCompletedDropletsList: ({ droplets }: { droplets: any[] }) => (
    <div data-testid="completed-droplets">
      {droplets.map((d) => (
        <div key={d.id}>{d.name}</div>
      ))}
    </div>
  ),
}));

describe("FriendCompletedDroplets", () => {
  const mockFriend = {
    id: 1,
    email: "test@example.com",
    firstName: "Test",
    lastName: "User",
    bio: "Test bio",
    profilePhoto: "test.jpg",
    isEnabled: true,
    isPublic: false,
    roles: [],
    linkedin: "https://linkedin.com/test",
    github: "https://github.com/test",
    website: "",
    firstTime: false,
    friendships: [],
    sent_requests: [],
    received_requests: [],
    blocked: [],
    was_blocked: [],
    enrollments: [],
    timeZone: "America/New_York" as TimeZone,
    groups: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows loading state initially", () => {
    render(<FriendCompletedDroplets friend={mockFriend} />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("asks for the friend's completed droplets and lists them", async () => {
    (getCompletedDropletsForUser as jest.Mock).mockResolvedValueOnce([
      { id: 1, name: "Test Droplet" },
    ]);

    render(<FriendCompletedDroplets friend={mockFriend} />);

    await waitFor(() => {
      expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
    });

    expect(getCompletedDropletsForUser).toHaveBeenCalledWith(mockFriend.id);
    expect(screen.getByText("Test Droplet")).toBeInTheDocument();
  });

  it("shows the empty state, not loading, when the list is withheld", async () => {
    (getCompletedDropletsForUser as jest.Mock).mockResolvedValueOnce(null);

    render(<FriendCompletedDroplets friend={mockFriend} />);

    expect(
      await screen.findByText("No completed droplets yet."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  });

  it("shows no completed droplets message when none available", async () => {
    render(<FriendCompletedDroplets friend={mockFriend} />);

    await waitFor(() => {
      expect(
        screen.getByText("No completed droplets yet."),
      ).toBeInTheDocument();
    });
  });
});
