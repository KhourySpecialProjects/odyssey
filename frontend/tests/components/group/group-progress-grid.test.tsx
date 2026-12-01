import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GroupProgressGrid } from "@/components/group/group-progress-grid";
import { GroupSemester } from "@/types";
import { getEnrollmentsByAuthorizedUser } from "@/lib/requests/enrollment";
import {
  makeDroplet,
  makeEnrollment,
  makeLesson,
} from "@/lib/testing/mock-helpers";

jest.mock("@/lib/requests/enrollment", () => ({
  getEnrollmentsByAuthorizedUser: jest.fn(),
}));

const mockedGetEnrollmentsByAuthorizedUser = jest.mocked(
  getEnrollmentsByAuthorizedUser,
);

describe("GroupProgressGrid", () => {
  const mockGroup = {
    id: 1,
    groupName: "Test Group",
    slug: "test-group",
    isArchived: false,
    semester: "SPRING" as GroupSemester,
    droplets: [
      makeDroplet({
        id: 1,
        name: "Test Droplet",
        isHidden: false,
        slug: "test-droplet",
        type: "knowledge",
        focusArea: "personal",
        learningObjectives: [],
        status: "published",
      }),
      makeDroplet({
        id: 2,
        name: "Test Droplet 2",
        isHidden: false,
        slug: "test-droplet-2",
        type: "knowledge",
        focusArea: "personal",
        learningObjectives: [],
        status: "published",
      }),
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (getEnrollmentsByAuthorizedUser as jest.Mock).mockResolvedValue([
      {
        droplet: { id: 1, lessons: [{ id: 1 }] },
        viewedLessons: [{ id: 1 }],
      },
    ]);
  });

  it("renders member names and droplet names", () => {
    render(
      <GroupProgressGrid group={mockGroup} statuses={{}} voyageStatuses={{}} />,
    );
    expect(screen.getByText("Test Droplet")).toBeInTheDocument();
  });

  it("renders the table header", () => {
    render(
      <GroupProgressGrid group={mockGroup} statuses={{}} voyageStatuses={{}} />,
    );
    expect(screen.getByText("Member")).toBeInTheDocument();
  });

  test("handles empty group data", () => {
    const emptyGroup = {
      ...mockGroup,
      droplets: [],
      members: [],
    };

    render(
      <GroupProgressGrid
        group={emptyGroup}
        statuses={{}}
        voyageStatuses={{}}
      />,
    );

    expect(
      screen.getByText(/No droplets have been added/i),
    ).toBeInTheDocument();
  });

  it("renders filter dropdown", () => {
    render(
      <GroupProgressGrid group={mockGroup} statuses={{}} voyageStatuses={{}} />,
    );
    expect(screen.getByText("Droplets — All")).toBeInTheDocument();
  });

  it("renders export button", () => {
    render(
      <GroupProgressGrid group={mockGroup} statuses={{}} voyageStatuses={{}} />,
    );
    expect(screen.getByText("Export")).toBeInTheDocument();
  });
});

describe("GroupProgressGrid staff view (ODY-1002)", () => {
  const member = (id: number, firstName: string, lastName: string) => ({
    id,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}@northeastern.edu`,
  });
  const droplets = [1, 2, 3, 4, 5].map((id) =>
    makeDroplet({ id, name: `Droplet ${id}`, slug: `droplet-${id}` }),
  );
  const group = {
    id: 1,
    groupName: "CS 3200",
    slug: "cs3200",
    isArchived: false,
    droplets,
    members: [member(1, "Ada", "Avery"), member(2, "Bo", "Brown")],
  } as unknown as Parameters<typeof GroupProgressGrid>[0]["group"];
  // Ada finished two droplets; Bo is halfway through one
  const statuses = {
    "1-1": { completionPercentage: 100, completionDate: undefined },
    "1-2": { completionPercentage: 100, completionDate: undefined },
    "2-1": { completionPercentage: 50, completionDate: undefined },
  };
  const renderGrid = () =>
    render(<GroupProgressGrid group={group} statuses={statuses} />);
  const memberOrder = () =>
    screen.getAllByRole("rowheader").map((cell) => cell.textContent);

  it("shows every droplet as a column, without paging", () => {
    renderGrid();

    expect(screen.getAllByRole("columnheader")).toHaveLength(1 + 5);
  });

  it("sums the group up in one stacked bar", () => {
    renderGrid();

    expect(
      screen.getByRole("img", {
        name: "Group progress: 2 done, 1 in progress, 7 not started",
      }),
    ).toBeInTheDocument();
  });

  it("lists members by name, or Behind first", async () => {
    const user = userEvent.setup();
    renderGrid();
    expect(memberOrder()).toEqual(["Ada Avery", "Bo Brown"]);

    const behindFirst = screen.getByRole("button", { name: "Behind first" });
    await user.click(behindFirst);

    expect(behindFirst).toHaveAttribute("aria-pressed", "true");
    expect(memberOrder()).toEqual(["Bo Brown", "Ada Avery"]);
  });
});
