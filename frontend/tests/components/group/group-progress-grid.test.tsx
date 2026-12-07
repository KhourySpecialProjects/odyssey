import { render, screen, within } from "@testing-library/react";
import { DateTime } from "luxon";
import userEvent from "@testing-library/user-event";
import { GroupProgressGrid } from "@/components/group/group-progress-grid";
import { DueDate, GroupSemester } from "@/types";
import { formatDueDate } from "@/lib/group-progress";
import { getEnrollmentsByAuthorizedUser } from "@/lib/requests/enrollment-server";
import {
  makeDroplet,
  makeEnrollment,
  makeLesson,
} from "@/lib/testing/mock-helpers";

jest.mock("@/lib/requests/enrollment-server", () => ({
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

describe("GroupProgressGrid staff view (ODY-1002, Figma Group cockpit)", () => {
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
  // Ada finished two droplets (40% overall); Bo is halfway through one (10%)
  const statuses = {
    "1-1": { completionPercentage: 100, completionDate: undefined },
    "1-2": { completionPercentage: 100, completionDate: undefined },
    "2-1": { completionPercentage: 50, completionDate: undefined },
  };
  // Droplet 1 is due in 3 days, so the summary is about it
  const due = DateTime.now().plus({ days: 3 });
  const dueDates = [
    { dueDate: due.toISO(), droplet: { id: 1 } },
  ] as unknown as DueDate[];
  const renderGrid = (
    props: Partial<Parameters<typeof GroupProgressGrid>[0]> = {},
  ) =>
    render(
      <GroupProgressGrid
        group={group}
        statuses={statuses}
        dueDates={dueDates}
        {...props}
      />,
    );
  const rank = (name: string) =>
    screen
      .getAllByRole("rowheader")
      .indexOf(screen.getByRole("rowheader", { name }));
  const footer = () => screen.getByText(/^Showing/);

  it("shows every droplet, its due date and an Overall column", () => {
    renderGrid();

    expect(screen.getAllByRole("columnheader")).toHaveLength(1 + 5 + 1);
    expect(
      screen.getByRole("columnheader", {
        name: `Droplet 1 Due ${formatDueDate(due)}`,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("No due date")).toHaveLength(4);
    expect(screen.getByText("40%")).toBeInTheDocument(); // Ada's overall
  });

  it("sums up the item due next in one stacked bar", () => {
    renderGrid();

    expect(
      screen.getByRole("img", {
        name: `Droplet 1 · due ${formatDueDate(due)} (in 3 days): 1 finished, 1 in progress, 0 not started`,
      }),
    ).toBeInTheDocument();
  });

  it("sums up overall progress when nothing has a due date", () => {
    renderGrid({ dueDates: [] });

    expect(
      screen.getByRole("img", {
        name: "Overall progress: 0 finished, 2 in progress, 0 not started",
      }),
    ).toBeInTheDocument();
  });

  it("shows each cell as Done, a percentage or Not started", () => {
    renderGrid();

    const bo = screen
      .getByRole("rowheader", { name: "Bo Brown" })
      .closest("tr")!;
    expect(within(bo).getByText("50%")).toBeInTheDocument();
    expect(within(bo).getAllByText("Not started")).toHaveLength(4);
    const ada = screen
      .getByRole("rowheader", { name: "Ada Avery" })
      .closest("tr")!;
    expect(within(ada).getAllByText("Done")).toHaveLength(2);
  });

  it("puts members Behind first, or sorts them by name", async () => {
    const user = userEvent.setup();
    renderGrid();
    expect(rank("Bo Brown")).toBeLessThan(rank("Ada Avery"));
    expect(footer()).toHaveTextContent(
      "Showing 2 of 2 members · sorted behind first",
    );

    await user.click(
      screen.getByRole("button", { name: "Sort: Behind first" }),
    );
    await user.click(screen.getByRole("menuitemradio", { name: "Name" }));

    expect(rank("Ada Avery")).toBeLessThan(rank("Bo Brown"));
    expect(footer()).toHaveTextContent("sorted by name");
  });

  it.each([
    ["Finished", "Ada Avery"], // finished the item due next
    ["Behind", "Bo Brown"], // below the group's average
  ])("filters to %s", async (filter, name) => {
    const user = userEvent.setup();
    renderGrid();

    await user.click(screen.getByRole("radio", { name: filter }));

    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    expect(screen.getByRole("rowheader", { name })).toBeInTheDocument();
  });

  it("searches members by name", async () => {
    const user = userEvent.setup();
    renderGrid();

    await user.type(
      screen.getByRole("searchbox", { name: "Search members" }),
      "bro",
    );

    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    expect(footer()).toHaveTextContent("Showing 1 of 2 members");
  });

  it("highlights the viewer's own row", () => {
    renderGrid({ currentUserId: 1 });

    expect(
      screen.getByRole("rowheader", { name: "Ada Avery (you)" }).closest("tr"),
    ).toHaveAttribute("aria-current", "true");
  });
});
