import { DateTime } from "luxon";
import {
  dueTone,
  groupTimelineItems,
  isNewlyAssigned,
  timelineDays,
} from "@/lib/group-timeline";

const ZONE = "America/New_York";
const NOW = DateTime.fromISO("2026-09-30T12:00:00", { zone: ZONE });
const inDays = (days: number) => NOW.plus({ days });

describe("dueTone (Figma Due chip)", () => {
  it.each([
    ["finished", inDays(-2), 100, "done"],
    ["past due", inDays(-1), 40, "overdue"],
    ["due within 3 days", inDays(3), 0, "soon"],
    ["due in a week", inDays(7), 0, "default"],
    ["undated", null, 0, "default"],
  ])("%s -> %s", (_label, due, percent, expected) => {
    expect(dueTone(due, percent, NOW)).toBe(expected);
  });
});

describe("isNewlyAssigned", () => {
  it.each([
    ["2 days ago", inDays(-2).toISO(), true],
    ["10 days ago", inDays(-10).toISO(), false],
    ["unknown", null, false],
  ])("assigned %s -> %s", (_label, assignedAt, expected) => {
    expect(isNewlyAssigned(assignedAt, NOW)).toBe(expected);
  });
});

describe("groupTimelineItems and timelineDays (ODY-1011)", () => {
  const group = {
    droplets: [
      { id: 1, name: "Joins", slug: "joins" },
      { id: 2, name: "Intro", slug: "intro" },
    ],
    playlists: [
      {
        id: 7,
        name: "Databases",
        slug: "db",
        droplets: [{ id: 1 }, { id: 2 }],
      },
    ],
  };
  const rows = [
    { dueDate: "2026-10-03T21:00:00.000Z", droplet: { id: 1 } },
    {
      dueDate: "2026-10-01T21:00:00.000Z",
      createdAt: "2026-09-29T12:00:00.000Z",
      droplet: { id: 1 },
    },
    { dueDate: "2026-10-03T15:00:00.000Z", playlist: { id: 7 } },
  ];
  // The student finished Joins only
  const items = groupTimelineItems(group, rows, (id) => (id === 1 ? 100 : 0));

  it("gives each item the student's earliest due date and progress", () => {
    expect(items).toEqual([
      expect.objectContaining({
        key: "droplet-1",
        href: "/d/joins",
        due: "2026-10-01T21:00:00.000Z",
        assignedAt: "2026-09-29T12:00:00.000Z",
        percent: 100,
      }),
      expect.objectContaining({ key: "droplet-2", due: null, percent: 0 }),
      expect.objectContaining({
        key: "playlist-7",
        href: "/p/db",
        percent: 50,
      }),
    ]);
  });

  it("puts them on their due day, earliest first, then the undated", () => {
    expect(
      timelineDays(items, ZONE).map(({ day, items: dayItems }) => [
        day?.toISODate() ?? null,
        dayItems.map((item) => item.key),
      ]),
    ).toEqual([
      ["2026-10-01", ["droplet-1"]],
      ["2026-10-03", ["playlist-7"]],
      [null, ["droplet-2"]],
    ]);
  });
});
