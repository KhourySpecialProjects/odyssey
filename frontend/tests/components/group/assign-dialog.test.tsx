import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AssignDialog } from "@/components/group/assign-dialog";
import { getAddableDroplets } from "@/lib/requests/droplet";
import { getPickablePlaylists } from "@/lib/requests/playlist";
import { makeDroplet } from "@/lib/testing/mock-helpers";

jest.mock("@/lib/requests/droplet", () => ({
  getAddableDroplets: jest.fn(),
}));
jest.mock("@/lib/requests/playlist", () => ({
  getPickablePlaylists: jest.fn(),
}));

const sql = makeDroplet({
  id: 1,
  name: "Intro to SQL",
  focusArea: "technical",
});
const interviews = makeDroplet({
  id: 2,
  name: "Interviewing",
  focusArea: "professional",
});
const draft = makeDroplet({ id: 3, name: "Draft one", status: "draft" });
const assigned = makeDroplet({ id: 4, name: "Already in the group" });
const databases = { id: 9, name: "Databases", slug: "db", droplets: [sql] };

const onAssign = jest.fn();
const onOpenChange = jest.fn();
const renderDialog = (props = {}) =>
  render(
    <AssignDialog
      open
      onOpenChange={onOpenChange}
      exclude={["droplet-4"]}
      onAssign={onAssign}
      {...props}
    />,
  );
const rows = () =>
  within(screen.getByRole("tabpanel"))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(getAddableDroplets)
    .mockResolvedValue([sql, interviews, draft, assigned]);
  jest.mocked(getPickablePlaylists).mockResolvedValue([databases] as never);
});

describe("AssignDialog (ODY-1010)", () => {
  it("lists droplets and playlists to pick, without drafts or what's assigned", async () => {
    renderDialog();

    expect(
      await screen.findByRole("tab", { name: "Droplets 2" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Playlists 1" }),
    ).toBeInTheDocument();
    expect(rows()).toEqual([
      expect.stringContaining("Interviewing"),
      expect.stringContaining("Intro to SQL"),
    ]);
  });

  it("narrows the list by search and by focus area", async () => {
    const user = userEvent.setup();
    renderDialog();
    await screen.findByText("Intro to SQL");

    await user.type(
      screen.getByRole("searchbox", { name: "Search droplets and playlists" }),
      "inter",
    );
    expect(rows()).toEqual([expect.stringContaining("Interviewing")]);

    await user.clear(screen.getByRole("searchbox"));
    await user.click(screen.getByRole("radio", { name: "Technical" }));
    expect(rows()).toEqual([expect.stringContaining("Intro to SQL")]);
  });

  it("assigns the picked items with a date each", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(
      await screen.findByRole("checkbox", { name: "Intro to SQL" }),
    );
    fireEvent.change(screen.getByLabelText("Due date for Intro to SQL"), {
      target: { value: "2026-12-12T17:00" },
    });
    await user.click(screen.getByRole("tab", { name: /Playlists/ }));
    await user.click(screen.getByRole("checkbox", { name: "Databases" }));
    expect(screen.getByText("2 selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Assign 2" }));

    expect(onAssign).toHaveBeenCalledWith([
      {
        kind: "droplet",
        item: sql,
        due: expect.objectContaining({ day: 12, hour: 17 }),
      },
      { kind: "playlist", item: databases, due: null },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("asks for no dates when withDates is off (the group edit form)", async () => {
    const user = userEvent.setup();
    renderDialog({ withDates: false });

    await user.click(
      await screen.findByRole("checkbox", { name: "Intro to SQL" }),
    );

    expect(
      screen.queryByLabelText("Due date for Intro to SQL"),
    ).not.toBeInTheDocument();
  });
});
