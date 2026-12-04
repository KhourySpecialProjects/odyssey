import { earnedBadge, getDropletBadge } from "@/lib/badges/earned";
import { getPickedBadges } from "@/lib/requests/droplet-badge";

jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));

const BADGE = { title: "Intro to SQL", emblemSvg: "<svg/>" };
const lessons = [{ id: 1 }, { id: 2 }];
const enrollment = (isComplete: boolean, viewed: number[] = []) => ({
  isComplete,
  viewedLessons: viewed.map((id) => ({ id })),
  droplet: { lessons },
});

beforeEach(() => jest.clearAllMocks());

describe("earnedBadge (ODY-990)", () => {
  it.each([
    ["a complete enrollment", enrollment(true), BADGE],
    [
      "every lesson viewed, completion not recorded yet",
      enrollment(false, [1, 2]),
      BADGE,
    ],
    ["an enrollment with lessons left", enrollment(false, [1]), null],
    ["no enrollment", undefined, null],
  ])("%s -> %o", (_label, e, expected) => {
    expect(earnedBadge(e, BADGE)).toBe(expected);
  });

  it("gives nothing when the droplet has no badge", () => {
    expect(earnedBadge(enrollment(true), null)).toBeNull();
  });
});

describe("getDropletBadge (ODY-990)", () => {
  it.each([
    [
      "the droplet's picked badge",
      { ok: true, data: [{ dropletId: 5, ...BADGE }] },
      BADGE,
    ],
    [
      "the badge under the droplet's new name after a rename",
      { ok: true, data: [{ dropletId: 5, ...BADGE, title: "Old Name" }] },
      BADGE,
    ],
    ["null when nothing is picked", { ok: true, data: [] }, null],
    ["null when the store can't be read", { ok: false, error: "failed" }, null],
  ])("reads %s", async (_label, result, expected) => {
    jest.mocked(getPickedBadges).mockResolvedValue(result as never);

    await expect(
      getDropletBadge({ id: 5, name: BADGE.title }),
    ).resolves.toEqual(expected);
    expect(getPickedBadges).toHaveBeenCalledWith([5]);
  });
});
