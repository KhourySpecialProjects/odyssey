import { DateTime } from "luxon";
import { dueDateKey, isDueDateChanged } from "@/lib/group-due-dates";

const SAVED = "2026-12-10T09:00:00.000Z";

describe("isDueDateChanged (ODY-1002)", () => {
  it.each([
    ["the same minute", SAVED, DateTime.fromISO("2026-12-10T09:00:30Z"), false],
    ["a different time", SAVED, DateTime.fromISO("2026-12-10T10:00Z"), true],
    ["a cleared date", SAVED, null, true],
    ["a first date", null, DateTime.fromISO(SAVED), true],
    ["nothing either way", null, null, false],
  ])("%s -> %s", (_label, saved, edited, expected) => {
    expect(isDueDateChanged(saved, edited)).toBe(expected);
  });
});

it("keys droplets and playlists apart", () => {
  expect(dueDateKey("droplet", 4)).not.toBe(dueDateKey("playlist", 4));
});
