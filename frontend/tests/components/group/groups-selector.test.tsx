import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GroupsActions } from "@/app/(groups)/g/dashboard/group-selector";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthorizedUserRoleTitle } from "@/lib/globals";

jest.mock("next-auth/react", () => ({ useSession: jest.fn() }));
jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("@/components/group/refresh-groups-button", () => ({
  RefreshGroupsButton: () => <button>Refresh</button>,
}));

describe("GroupsActions", () => {
  const push = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({ push });
  });

  it("shows Refresh but no Create group for a student", () => {
    (useSession as jest.Mock).mockReturnValue({
      data: { user: { roles: [AuthorizedUserRoleTitle.User] } },
    });
    render(<GroupsActions />);
    expect(screen.getByText("Refresh")).toBeInTheDocument();
    expect(screen.queryByText("Create group")).not.toBeInTheDocument();
  });

  it("shows Create group for a content creator and routes to management", async () => {
    (useSession as jest.Mock).mockReturnValue({
      data: { user: { roles: [AuthorizedUserRoleTitle.ContentCreator] } },
    });
    render(<GroupsActions />);
    await userEvent.click(screen.getByText("Create group"));
    expect(push).toHaveBeenCalledWith("/g/management");
  });

  it("no longer renders the role pills", () => {
    (useSession as jest.Mock).mockReturnValue({
      data: { user: { roles: [AuthorizedUserRoleTitle.ContentCreator] } },
    });
    render(<GroupsActions />);
    expect(screen.queryByText("Member")).not.toBeInTheDocument();
    expect(screen.queryByText("Archived")).not.toBeInTheDocument();
  });
});
