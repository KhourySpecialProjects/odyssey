import { render, screen, within } from "@testing-library/react";
import GroupsPage from "@/app/(groups)/g/dashboard/page";
import { getCachedUserGroups } from "@/lib/requests/cached";
import type { Group } from "@/types";

const USER_ID = 5;

jest.mock("next/navigation", () => ({
  redirect: jest.fn(),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { roles: [] } } }),
}));
jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn().mockResolvedValue({ email: "me@x.edu" }),
}));
jest.mock("@/lib/auth/current-user-id", () => ({
  getAuthorizedUserId: jest.fn().mockResolvedValue(5),
}));
jest.mock("@/lib/requests/cached", () => ({ getCachedUserGroups: jest.fn() }));
jest.mock("@/components/group/refresh-groups-button", () => ({
  RefreshGroupsButton: () => <button>Refresh</button>,
}));
jest.mock("@/components/group/group-card", () => ({
  GroupArchiveControls: () => null,
}));

const me = { id: USER_ID };
const other = { id: 99 };

function g(id: number, name: string, over: Partial<Group>): Group {
  return {
    id,
    groupName: name,
    slug: name.toLowerCase(),
    isArchived: false,
    creator: { id: 99, firstName: "Pat", lastName: "Prof", email: "p@x" },
    admins: [],
    managers: [],
    members: [],
    users_archived: [],
    ...over,
  } as unknown as Group;
}

async function renderPage(groups: Group[]) {
  (getCachedUserGroups as jest.Mock).mockResolvedValue(groups);
  render(await GroupsPage({ searchParams: Promise.resolve({}) }));
}

describe("Groups page", () => {
  it("splits groups into lead (admin, creator) and in (member), once each", async () => {
    await renderPage([
      g(1, "AsAdmin", { admins: [me] as never }),
      g(2, "AsCreator", { creator: me as never }),
      g(3, "AsMember", { members: [me] as never }),
      g(4, "Both", { admins: [me] as never, members: [me] as never }),
    ]);
    const lead = screen.getByRole("region", { name: "Groups you lead" });
    const joined = screen.getByRole("region", { name: "Groups you're in" });
    expect(
      within(lead)
        .getAllByRole("listitem")
        .map((li) => within(li).getAllByRole("link")[0].textContent),
    ).toEqual(["AsAdmin", "AsCreator", "Both"]);
    expect(within(joined).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getAllByText("Both")).toHaveLength(1);
  });

  it("moves archived groups behind the toggle and keeps Refresh", async () => {
    await renderPage([
      g(1, "Live", { members: [me] as never }),
      g(2, "Gone", { members: [me] as never, users_archived: [me] as never }),
    ]);
    expect(screen.queryByText("Gone")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show archived (1)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Refresh")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Groups" })).toBeInTheDocument();
  });

  it("shows the empty state with no groups", async () => {
    await renderPage([]);
    expect(
      screen.getByText("You're not in any groups yet"),
    ).toBeInTheDocument();
    void other;
  });
});
