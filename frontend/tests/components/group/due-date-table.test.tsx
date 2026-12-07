import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DueDateTable } from "@/components/group/due-date-table";
import {
  assignDropletDueDate,
  assignPlaylistDueDate,
  enrollUsers,
  updateGroup,
} from "@/lib/requests/groups";
import type { Group } from "@/types";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/requests/groups", () => ({
  assignDropletDueDate: jest.fn(),
  assignPlaylistDueDate: jest.fn(),
  updateGroup: jest.fn(),
  enrollUsers: jest.fn(),
}));
// The dialog has its own tests; here it just hands back two picks
const mockPicks = [
  {
    kind: "droplet",
    item: { id: 5, name: "Joins", slug: "joins" },
    due: DateTime.fromISO("2026-12-12T17:00"),
  },
  {
    kind: "playlist",
    item: { id: 6, name: "Career", slug: "career" },
    due: null,
  },
];
jest.mock("@/components/group/assign-dialog", () => ({
  AssignDialog: ({
    open,
    onAssign,
  }: {
    open: boolean;
    onAssign: (p: unknown) => void;
  }) =>
    open ? <button onClick={() => onAssign(mockPicks)}>Pick two</button> : null,
}));

const refresh = jest.fn();
const droplet = { id: 4, name: "Intro to SQL", slug: "intro-to-sql" };
const playlist = { id: 4, name: "Databases", slug: "databases" };
const group = {
  id: 1,
  slug: "cs3200",
  members: [{ id: 9 }],
  droplets: [droplet],
  playlists: [playlist],
} as unknown as Group;
const SAVED = "2026-12-10T09:00:00.000Z";

const renderTable = (props = {}) =>
  render(
    <DueDateTable
      group={group}
      initialDueDates={{ "droplet-4": SAVED, "playlist-4": null }}
      {...props}
    />,
  );
const picker = (name: string) => screen.getByLabelText(`Due date for ${name}`);
const rowOf = (name: string) =>
  screen.getByRole("link", { name }).closest("tr")!;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useRouter).mockReturnValue({ refresh } as never);
  jest.mocked(assignDropletDueDate).mockResolvedValue({ success: true });
  jest.mocked(assignPlaylistDueDate).mockResolvedValue({ success: true });
  jest
    .mocked(updateGroup)
    .mockResolvedValue({ ok: true, error: null, data: group });
  jest
    .mocked(enrollUsers)
    .mockResolvedValue({ ok: true, error: null, data: null });
});

describe("DueDateTable (ODY-1002)", () => {
  it("shows every item's saved date, with nothing to save yet", () => {
    renderTable();

    expect(picker("Intro to SQL")).toHaveValue("2026-12-10T09:00");
    expect(picker("Databases")).toHaveValue("");
    // The save bar is hidden; only screen readers hear its status
    expect(
      screen.getByText("All due dates saved").closest("[aria-live]"),
    ).toHaveClass("sr-only");
    expect(
      screen.queryByRole("button", { name: "Save" }),
    ).not.toBeInTheDocument();
  });

  it("marks edited rows and saves only those with one Save", async () => {
    const user = userEvent.setup();
    renderTable();

    fireEvent.change(picker("Databases"), {
      target: { value: "2026-12-12T17:00" },
    });
    await user.click(
      screen.getByRole("button", {
        name: "Clear the due date for Intro to SQL",
      }),
    );

    expect(rowOf("Databases")).toHaveAttribute("data-changed", "true");
    expect(rowOf("Intro to SQL")).toHaveAttribute("data-changed", "true");
    expect(screen.getByText("2 unsaved changes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(assignDropletDueDate).toHaveBeenCalledWith(
      null,
      group.id,
      droplet.id,
    );
    expect(assignPlaylistDueDate).toHaveBeenCalledWith(
      expect.stringMatching(/^2026-12-12T17:00/),
      group.id,
      playlist.id,
    );
    await waitFor(() =>
      expect(screen.getByText("All due dates saved")).toBeInTheDocument(),
    );
    expect(rowOf("Databases")).not.toHaveAttribute("data-changed");
    expect(toast.success).toHaveBeenCalledWith("Saved 2 due dates");
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps a row that failed to save marked, and says which", async () => {
    const user = userEvent.setup();
    jest
      .mocked(assignPlaylistDueDate)
      .mockResolvedValue({ success: false, error: "Strapi is down" });
    renderTable();

    fireEvent.change(picker("Databases"), {
      target: { value: "2026-12-12T17:00" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't save Databases. Try again.",
      ),
    );
    expect(rowOf("Databases")).toHaveAttribute("data-changed", "true");
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument();
  });

  it("puts every edit back with Discard", async () => {
    const user = userEvent.setup();
    renderTable();

    fireEvent.change(picker("Intro to SQL"), {
      target: { value: "2026-12-11T09:00" },
    });
    await user.click(screen.getByRole("button", { name: "Discard" }));

    expect(picker("Intro to SQL")).toHaveValue("2026-12-10T09:00");
    expect(rowOf("Intro to SQL")).not.toHaveAttribute("data-changed");
    expect(assignDropletDueDate).not.toHaveBeenCalled();
  });
});

describe("DueDateTable + Assign (ODY-1010)", () => {
  const pickTwo = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole("button", { name: "Assign" }));
    await user.click(screen.getByRole("button", { name: "Pick two" }));
  };

  it("adds the picks as unsaved New rows", async () => {
    const user = userEvent.setup();
    renderTable();

    await pickTwo(user);

    expect(rowOf("Joins")).toHaveAttribute("data-new", "true");
    expect(rowOf("Career")).toHaveAttribute("data-changed", "true");
    expect(picker("Joins")).toHaveValue("2026-12-12T17:00");
    expect(screen.getByText("2 unsaved changes")).toBeInTheDocument();
  });

  it("saves the picks to the group, keeping its items, then writes their dates", async () => {
    const user = userEvent.setup();
    renderTable();
    await pickTwo(user);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(updateGroup).toHaveBeenCalledWith(1, {
      droplets: [{ id: 4 }, { id: 5 }],
      playlists: [{ id: 4 }, { id: 6 }],
    });
    expect(enrollUsers).toHaveBeenCalledWith(group.id);
    expect(assignDropletDueDate).toHaveBeenCalledWith(
      expect.stringMatching(/^2026-12-12T17:00/),
      group.id,
      mockPicks[0].item.id,
    );
    expect(assignPlaylistDueDate).not.toHaveBeenCalled(); // Career has no date
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Assigned 2 items and saved 1 due date",
      ),
    );
    expect(rowOf("Joins")).not.toHaveAttribute("data-new");
  });

  it("keeps the picks when the group can't be updated", async () => {
    const user = userEvent.setup();
    jest.mocked(updateGroup).mockRejectedValue(new Error("Strapi is down"));
    renderTable();
    await pickTwo(user);

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't assign Joins, Career. Try again.",
      ),
    );
    expect(rowOf("Joins")).toHaveAttribute("data-new", "true");
    expect(assignDropletDueDate).not.toHaveBeenCalled();
  });

  it("drops a pick with Remove, and opens on arrival from the group header", async () => {
    const user = userEvent.setup();
    renderTable({ openAssign: true });

    await user.click(screen.getByRole("button", { name: "Pick two" }));
    await user.click(
      screen.getByRole("button", { name: "Don't assign Career" }),
    );

    expect(
      screen.queryByRole("link", { name: "Career" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument();
  });
});
