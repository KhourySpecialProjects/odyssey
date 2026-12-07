import { submittedLine, viewedLabel } from "@/lib/review-progress";

const NOW = new Date("2026-09-30T14:00:00-04:00");
const ada = { id: 1, firstName: "Ada", lastName: "Lovelace" };

describe("submittedLine", () => {
  it.each([
    [
      "name and date",
      { submittedAt: "2026-09-28T09:00:00-04:00", submittedBy: ada },
      "Submitted by Ada Lovelace · Mon, Sep 28 · waiting 2 days",
    ],
    [
      "no name",
      { submittedAt: "2026-09-28T09:00:00-04:00", submittedBy: null },
      "Submitted · Mon, Sep 28 · waiting 2 days",
    ],
    [
      "one day",
      { submittedAt: "2026-09-29T09:00:00-04:00", submittedBy: ada },
      "Submitted by Ada Lovelace · Tue, Sep 29 · waiting 1 day",
    ],
    [
      "three hours",
      { submittedAt: "2026-09-30T11:00:00-04:00", submittedBy: ada },
      "Submitted by Ada Lovelace · Wed, Sep 30 · waiting under a day",
    ],
    [
      "name only",
      { submittedAt: null, submittedBy: ada },
      "Submitted by Ada Lovelace",
    ],
    ["nothing", { submittedAt: null, submittedBy: null }, null],
  ])("%s", (_name, droplet, expected) => {
    expect(submittedLine(droplet, NOW)).toBe(expected);
  });
});

it("viewedLabel", () => {
  expect(viewedLabel(1, 3)).toBe("Viewed 1 of 3 lessons");
});
