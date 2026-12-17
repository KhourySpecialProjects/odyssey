import { DateTime } from "luxon";
import { upcomingDueDates } from "@/lib/home/due-soon";
import type { DueDate } from "@/types";

const ZONE = "America/Chicago";
// 2026-12-16 15:00 in Chicago.
const now = DateTime.fromISO("2026-12-16T15:00:00", { zone: ZONE });

const row = (iso: string, overrides: Record<string, unknown> = {}): DueDate =>
  ({
    dueDate: iso,
    droplet: { id: 1, name: "Intro", slug: "intro" },
    group: { id: 9, groupName: "CS 101" },
    ...overrides,
  }) as unknown as DueDate;

const run = (rows: DueDate[], limit?: number) =>
  upcomingDueDates(rows, { now, timeZone: ZONE, limit });

describe("upcomingDueDates", () => {
  it.each([
    ["yesterday is dropped", "2026-12-15T23:00:00-06:00", 0],
    ["earlier today is kept", "2026-12-16T09:00:00-06:00", 1],
    [
      "a UTC time that is still yesterday in Chicago is dropped",
      "2026-12-16T05:00:00Z",
      0,
    ],
  ])("%s", (_name, iso, count) => {
    expect(run([row(iso)])).toHaveLength(count);
  });

  it.each([
    ["in 7 days", "2026-12-23T12:00:00-06:00", "soon"],
    ["in 8 days", "2026-12-24T12:00:00-06:00", "default"],
  ])("tones a date %s", (_name, iso, tone) => {
    expect(run([row(iso)])[0].tone).toBe(tone);
  });

  it("sorts soonest first and keeps the limit", () => {
    const rows = [
      row("2026-12-30T12:00:00-06:00", {
        droplet: { id: 4, name: "D", slug: "d" },
      }),
      row("2026-12-18T12:00:00-06:00", {
        droplet: { id: 2, name: "B", slug: "b" },
      }),
      row("2026-12-20T12:00:00-06:00", {
        droplet: { id: 3, name: "C", slug: "c" },
      }),
      row("2026-12-19T12:00:00-06:00", {
        droplet: { id: 5, name: "E", slug: "e" },
      }),
    ];
    expect(run(rows).map((r) => r.title)).toEqual(["B", "E", "C"]);
  });

  it("links droplets and playlists, and skips rows with neither", () => {
    const rows = [
      row("2026-12-18T12:00:00-06:00"),
      row("2026-12-19T12:00:00-06:00", {
        droplet: undefined,
        playlist: { id: 2, name: "Path", slug: "path" },
      }),
      row("2026-12-20T12:00:00-06:00", { droplet: undefined }),
    ];
    const out = run(rows);
    expect(out.map((r) => r.href)).toEqual(["/d/intro", "/p/path"]);
    expect(out[0].groupName).toBe("CS 101");
  });

  it.each([
    [
      "keeps the earliest of two rows for the same item and group",
      ["2026-12-22T12:00:00-06:00", "2026-12-18T12:00:00-06:00"],
      ["2026-12-18T12:00:00-06:00"],
    ],
    [
      "drops the item when its earliest row is past, as /g/[slug] does",
      ["2026-12-15T12:00:00-06:00", "2026-12-22T12:00:00-06:00"],
      [],
    ],
  ])("%s", (_name, isos, expected) => {
    const out = run(isos.map((iso) => row(iso)));
    expect(out.map((r) => r.dueDate.toISO())).toEqual(
      expected.map((iso) => DateTime.fromISO(iso, { zone: ZONE }).toISO()),
    );
  });

  it("lists the same item once per group", () => {
    const out = run([
      row("2026-12-18T12:00:00-06:00"),
      row("2026-12-19T12:00:00-06:00", {
        group: { id: 10, groupName: "CS 102" },
      }),
    ]);
    expect(out.map((r) => r.groupName)).toEqual(["CS 101", "CS 102"]);
  });
});
