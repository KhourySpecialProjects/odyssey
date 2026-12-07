import { draftBanner, draftStatus } from "@/lib/draft-status";

const base = { status: "draft", changesRequested: false };

describe("draft status rules", () => {
  it.each([
    ["plain draft", base, "draft", null],
    ["published", { ...base, status: "published" }, "published", null],
    ["in review", { ...base, inReview: true }, "review", null],
    [
      "changes requested",
      { ...base, changesRequested: true },
      "changes",
      "changes",
    ],
    [
      "live copy",
      { ...base, status: "edit", originalDropletId: 4 },
      "live",
      "live",
    ],
    [
      "in review beats live copy",
      { ...base, inReview: true, originalDropletId: 4 },
      "review",
      "live",
    ],
    [
      "changes beats live copy",
      { ...base, changesRequested: true, originalDropletId: 4 },
      "changes",
      "changes",
    ],
    [
      "published beats all",
      {
        status: "published",
        inReview: true,
        changesRequested: true,
        originalDropletId: 4,
      },
      "published",
      null,
    ],
  ])("%s", (_n, input, status, banner) => {
    expect(draftStatus(input)).toBe(status);
    expect(draftBanner(input)).toBe(banner);
  });
});
