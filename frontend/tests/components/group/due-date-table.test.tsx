import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DueDateTable } from "@/components/group/due-date-table";
import {
  assignDropletDueDate,
  assignPlaylistDueDate,
} from "@/lib/requests/groups";
import type { Group } from "@/types";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/requests/groups", () => ({
  assignDropletDueDate: jest.fn(),
  assignPlaylistDueDate: jest.fn(),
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

const renderTable = () =>
  render(
    <DueDateTable
      group={group}
      initialDueDates={{ "droplet-4": SAVED, "playlist-4": null }}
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

    expect(assignDropletDueDate).toHaveBeenCalledWith(null, group, droplet);
    expect(assignPlaylistDueDate).toHaveBeenCalledWith(
      expect.stringMatching(/^2026-12-12T17:00/),
      group,
      playlist,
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
