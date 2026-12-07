import { feedTimeDetail, feedTimeLabel } from "@/lib/feed-time";

// 6:00 PM in New York on Mon Jul 15, 2024
const now = new Date("2024-07-15T22:00:00Z");
const zone = "America/New_York";

describe("feedTimeLabel (ODY-1031)", () => {
  it.each([
    ["today", "2024-07-15T13:10:00Z", "Today, 9:10 AM"],
    ["yesterday", "2024-07-14T15:00:00Z", "Yesterday"],
    // 11:30 PM on Jul 14 in New York, though Jul 15 in UTC
    ["yesterday in the zone", "2024-07-15T03:30:00Z", "Yesterday"],
    ["calendar days, not 24 hours", "2024-07-12T23:30:00Z", "3 days ago"],
    ["6 days", "2024-07-09T15:00:00Z", "6 days ago"],
    ["a week or more, this year", "2024-07-08T15:00:00Z", "Jul 8"],
    ["another year", "2023-03-20T13:15:00Z", "Mar 20, 2023"],
    ["a future date", "2024-08-01T15:00:00Z", "Aug 1"],
    ["an invalid date", "not-a-date", ""],
    ["no date", undefined, ""],
  ])("labels %s", (_case, when, label) => {
    expect(feedTimeLabel(when, { now, zone })).toBe(label);
  });

  it.each([
    ["2024-07-15", "Today"],
    ["2024-07-14", "Yesterday"],
    ["2024-06-01", "Jun 1"],
  ])("labels the day %s without a time", (day, label) => {
    expect(feedTimeLabel(day, { now, zone, dateOnly: true })).toBe(label);
  });
});

describe("feedTimeDetail", () => {
  it("gives the full date and time, and a UTC instant", () => {
    expect(feedTimeDetail("2024-06-15T14:30:00Z", { zone })).toEqual({
      title: "Jun 15, 2024, 10:30 AM",
      iso: "2024-06-15T14:30:00.000Z",
    });
  });

  it("gives only the date for a day", () => {
    expect(feedTimeDetail("2024-06-15", { zone, dateOnly: true })).toEqual({
      title: "Jun 15, 2024",
      iso: "2024-06-15",
    });
  });
});
