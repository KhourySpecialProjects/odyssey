import { render, screen, within } from "@testing-library/react";
import { DateTime } from "luxon";
import { GroupTimeline } from "@/components/group/group-timeline";
import type { TimelineItem } from "@/lib/group-timeline";

const ZONE = "America/New_York";
const NOW = DateTime.fromISO("2026-09-30T12:00:00", { zone: ZONE });
const item = (overrides: Partial<TimelineItem>): TimelineItem => ({
  key: "droplet-1",
  kind: "droplet",
  name: "Joins",
  href: "/d/joins",
  due: null,
  assignedAt: null,
  percent: 0,
  ...overrides,
});
const items = [
  item({ key: "droplet-1", name: "Joins", due: "2026-09-28T21:00:00.000Z" }),
  item({
    key: "playlist-7",
    kind: "playlist",
    name: "Databases",
    href: "/p/db",
    due: "2026-10-03T15:00:00.000Z",
    assignedAt: "2026-09-29T12:00:00.000Z",
    percent: 50,
  }),
  item({
    key: "droplet-2",
    name: "Intro",
    due: "2026-09-29T15:00:00.000Z",
    percent: 100,
  }),
  item({ key: "droplet-3", name: "Indexes" }),
];
const renderTimeline = (list = items) =>
  render(<GroupTimeline items={list} timeZone={ZONE} now={NOW} />);
const rowOf = (name: string) =>
  screen.getByRole("link", { name }).closest("li")!;

describe("GroupTimeline (ODY-1011)", () => {
  it("lays every assigned item out by due day, then the undated", () => {
    renderTimeline();

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual([
      "Mon, Sep 28 · 2 days ago",
      "Tue, Sep 29 · yesterday",
      "Sat, Oct 3 · in 3 days",
      "No due date",
    ]);
  });

  it.each([
    ["Joins", "Overdue · Sep 28", "text-danger"],
    ["Intro", "Done", "text-success"],
    ["Databases", "Due Sat, Oct 3", "text-warning"],
  ])("shows %s as %s", (name, chip, tone) => {
    renderTimeline();

    expect(within(rowOf(name)).getByText(chip)).toHaveClass(tone);
  });

  it("marks newly assigned items and shows progress so far", () => {
    renderTimeline();

    expect(within(rowOf("Databases")).getByText("New")).toBeInTheDocument();
    expect(within(rowOf("Databases")).getByText("50%")).toBeInTheDocument();
    expect(within(rowOf("Joins")).queryByText("New")).not.toBeInTheDocument();
    expect(within(rowOf("Indexes")).queryByText(/Due|Overdue/)).toBeNull();
  });

  it("says so when nothing is assigned", () => {
    renderTimeline([]);

    expect(
      screen.getByText("Nothing is assigned to this group yet."),
    ).toBeInTheDocument();
  });
});
