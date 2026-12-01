import { earnedBadge } from "@/lib/badges/earned";

const BADGE = { title: "Intro to SQL", emblemSvg: "<svg/>" };
const lessons = [{ id: 1 }, { id: 2 }];
const enrollment = (isComplete: boolean, viewed: number[] = []) => ({
  isComplete,
  viewedLessons: viewed.map((id) => ({ id })),
  droplet: { lessons },
});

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
