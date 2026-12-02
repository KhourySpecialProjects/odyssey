import {
  badgeCountLabel,
  buildEarnedBadges,
  type BadgeEnrollment,
} from "@/lib/badges/earned-list";

const enrollment = (
  dropletId: number,
  over: Partial<BadgeEnrollment> = {},
): BadgeEnrollment => ({
  id: dropletId * 10,
  isComplete: true,
  completionDate: "2026-01-01T00:00:00.000Z",
  viewedLessons: [],
  droplet: { id: dropletId, name: `D${dropletId}`, slug: `d${dropletId}` },
  ...over,
});
const badge = (dropletId: number) => ({
  dropletId,
  title: `B${dropletId}`,
  emblemSvg: "<svg/>",
});
const ids = (list: { dropletId: number }[]) => list.map((i) => i.dropletId);

describe("buildEarnedBadges (ODY-991)", () => {
  it("lists the newest finish first", () => {
    const list = buildEarnedBadges(
      [
        enrollment(1, { completionDate: "2026-01-01T00:00:00.000Z" }),
        enrollment(2, { completionDate: "2026-03-01T00:00:00.000Z" }),
        enrollment(3, { completionDate: "2026-02-01T00:00:00.000Z" }),
      ],
      [badge(1), badge(2), badge(3)],
    );
    expect(ids(list)).toEqual([2, 3, 1]);
    expect(list[0]).toMatchObject({ name: "D2", slug: "d2", title: "B2" });
  });

  it.each([
    ["a completed droplet with no badge", enrollment(1), []],
    ["an incomplete enrollment", enrollment(1, { isComplete: false }), [1]],
    [
      "an enrollment whose droplet is gone",
      enrollment(1, { droplet: null }),
      [1],
    ],
  ])("leaves out %s", (_label, e, badged) => {
    expect(buildEarnedBadges([e], badged.map(badge))).toEqual([]);
  });

  it("counts a droplet with every lesson viewed as finished", () => {
    const e = enrollment(1, {
      isComplete: false,
      completionDate: null,
      viewedLessons: [{ id: 5 }],
      droplet: { id: 1, name: "D1", slug: "d1", lessons: [{ id: 5 }] },
    });
    expect(buildEarnedBadges([e], [badge(1)])).toHaveLength(1);
  });

  it("lists a droplet once, at its latest finish", () => {
    const list = buildEarnedBadges(
      [
        enrollment(1, { completionDate: "2026-01-01T00:00:00.000Z" }),
        enrollment(1, { completionDate: "2026-04-01T00:00:00.000Z" }),
      ],
      [badge(1)],
    );
    expect(list).toHaveLength(1);
    expect(list[0].finishedAt).toBe("2026-04-01T00:00:00.000Z");
  });

  it.each([
    [1, "1 badge"],
    [0, "0 badges"],
    [12, "12 badges"],
  ])("labels %i as %s", (count, label) => {
    expect(badgeCountLabel(count)).toBe(label);
  });
});
