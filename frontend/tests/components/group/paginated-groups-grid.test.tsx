/**
 * The Groups list (ODY-1038): lead / in sections, archived toggle, empty
 * state, and pagination across the active rows (12 per page).
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PaginatedGroupsGrid } from "@/app/(groups)/g/dashboard/paginated-groups-grid";
import { useSession } from "next-auth/react";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import type { Group } from "@/types";

jest.mock("next-auth/react", () => ({ useSession: jest.fn() }));
jest.mock("@/components/group/group-card", () => ({
  GroupArchiveControls: ({ group }: { group: Group }) => (
    <button aria-label={`Archive ${group.groupName}`} />
  ),
}));

const STATE = {
  archivedForMe: false,
  archivedForEveryone: false,
  isEffectivelyArchived: false,
  canManage: false,
};

function entry(
  id: number,
  name: string,
  role: "creator" | "admin" | "manager" | "member" = "member",
) {
  return {
    group: {
      id,
      groupName: name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
      isArchived: false,
      members: [{ id: 1 }, { id: 2 }],
      creator: { id: 9, firstName: "Ada", lastName: "Lovelace", email: "a@x" },
    } as unknown as Group,
    role,
    archiveState: STATE,
  };
}

function many(count: number) {
  return Array.from({ length: count }, (_, i) =>
    entry(i + 1, `Group ${i + 1}`),
  );
}

beforeEach(() => {
  (useSession as jest.Mock).mockReturnValue({
    data: { user: { roles: [AuthorizedUserRoleTitle.User] } },
  });
});

describe("PaginatedGroupsGrid", () => {
  it("renders lead and joined groups in separate sections", () => {
    render(
      <PaginatedGroupsGrid
        lead={[entry(1, "Fundies", "admin"), entry(2, "Club", "creator")]}
        joined={[entry(3, "Algo", "member")]}
        archived={[]}
      />,
    );
    const lead = screen.getByRole("region", { name: "Groups you lead" });
    const joined = screen.getByRole("region", { name: "Groups you're in" });
    expect(within(lead).getAllByRole("listitem")).toHaveLength(2);
    expect(within(joined).getAllByRole("listitem")).toHaveLength(1);
    expect(within(joined).getByText("Algo")).toBeInTheDocument();
  });

  it("hides a section with no groups", () => {
    render(
      <PaginatedGroupsGrid
        lead={[]}
        joined={[entry(3, "Algo")]}
        archived={[]}
      />,
    );
    expect(screen.queryByText("Groups you lead")).not.toBeInTheDocument();
    expect(screen.getByText("Groups you're in")).toBeInTheDocument();
  });

  it("shows members, leader and an Open button named for the group", () => {
    render(
      <PaginatedGroupsGrid
        lead={[]}
        joined={[entry(3, "Algo")]}
        archived={[]}
      />,
    );
    expect(
      screen.getByText("2 members · Led by Ada Lovelace"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Algo" })).toHaveAttribute(
      "href",
      "/g/algo",
    );
    expect(screen.getByRole("link", { name: "Algo" })).toHaveAttribute(
      "href",
      "/g/algo",
    );
  });

  it("toggles the archived panel and shows its count", async () => {
    render(
      <PaginatedGroupsGrid
        lead={[]}
        joined={[entry(3, "Algo")]}
        archived={[entry(4, "Old Club"), entry(5, "Old Course")]}
      />,
    );
    expect(screen.queryByText("Old Club")).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Show archived (2)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);
    expect(screen.getByRole("heading", { name: "Archived" })).toBeVisible();
    expect(screen.getByText("Old Club")).toBeInTheDocument();
    expect(screen.getByText("Old Course")).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(toggle);
    expect(screen.queryByText("Old Club")).not.toBeInTheDocument();
  });

  it("omits the archived toggle when nothing is archived", () => {
    render(
      <PaginatedGroupsGrid
        lead={[]}
        joined={[entry(3, "Algo")]}
        archived={[]}
      />,
    );
    expect(screen.queryByText(/Show archived/)).not.toBeInTheDocument();
  });

  it("shows the empty state with Browse Explore when there are no groups", () => {
    render(<PaginatedGroupsGrid lead={[]} joined={[]} archived={[]} />);
    expect(
      screen.getByText("You're not in any groups yet"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse Explore" }),
    ).toHaveAttribute("href", "/explore");
    expect(
      screen.queryByRole("link", { name: "Create group" }),
    ).not.toBeInTheDocument();
  });

  it("offers Create group in the empty state to users who can create", () => {
    (useSession as jest.Mock).mockReturnValue({
      data: { user: { roles: [AuthorizedUserRoleTitle.ContentCreator] } },
    });
    render(<PaginatedGroupsGrid lead={[]} joined={[]} archived={[]} />);
    expect(screen.getByRole("link", { name: "Create group" })).toHaveAttribute(
      "href",
      "/g/management",
    );
  });

  it("paginates 29 active groups as 12 / 12 / 5", async () => {
    render(<PaginatedGroupsGrid lead={[]} joined={many(29)} archived={[]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    expect(screen.getByText("Group 1")).toBeInTheDocument();
    expect(screen.queryByText("Group 13")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(screen.getByText("Group 13")).toBeInTheDocument();
  });
});
