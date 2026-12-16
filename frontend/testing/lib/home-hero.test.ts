import { pickHero, suggestVoyage } from "@/lib/home/hero";
import type { HeroInput } from "@/lib/home/hero";
import type { Enrollment, FocusArea, Voyage } from "@/types";

const lesson = (id: number) => ({
  id,
  slug: `l${id}`,
  name: `Lesson ${id}`,
  orderIndex: id,
});

/** A voyage with one droplet island per droplet id. */
function voyage(
  id: number,
  dropletIds: number[],
  focusArea: FocusArea = "technical",
  name = `Voyage ${id}`,
): Voyage {
  return {
    id,
    name,
    slug: `v${id}`,
    voyage_nodes: dropletIds.map((d, i) => ({
      id: id * 100 + i,
      isMainPath: true,
      branchType: "required",
      nodeType: "droplet",
      orderIndex: i,
      label: `Island ${i}`,
      droplet: {
        id: d,
        slug: `d${d}`,
        name: `Droplet ${d}`,
        status: "published",
        focusArea,
      },
    })),
  } as unknown as Voyage;
}

function enrollment(
  dropletId: number,
  lastProgressDate: string | null,
  viewed = 1,
  overrides: Partial<Enrollment> = {},
): Enrollment {
  return {
    id: String(dropletId),
    isComplete: false,
    lastProgressDate,
    viewedLessons: [1, 2, 3]
      .slice(0, viewed)
      .map((i) => ({ id: dropletId * 10 + i })),
    droplet: {
      id: dropletId,
      slug: `d${dropletId}`,
      name: `Droplet ${dropletId}`,
      lessons: [1, 2, 3].map((i) => ({ ...lesson(dropletId * 10 + i) })),
    },
    ...overrides,
  } as unknown as Enrollment;
}

const input = (overrides: Partial<HeroInput> = {}): HeroInput => ({
  enrollments: [],
  voyageEnrollments: [],
  completedNodeIds: [],
  voyages: [],
  focusAreas: [],
  completions: new Map(),
  ...overrides,
});

const V1 = voyage(1, [11, 12]);

describe("pickHero", () => {
  it.each([
    [
      "voyage only",
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-01" }],
      }),
      "voyage",
    ],
    [
      "droplet only",
      input({ enrollments: [enrollment(5, "2026-12-02")] }),
      "droplet",
    ],
    [
      "droplet inside the voyage folds into it",
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-01" }],
        enrollments: [enrollment(11, "2026-12-09")],
      }),
      "voyage",
    ],
    [
      "standalone droplet newer than the voyage",
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-01" }],
        enrollments: [enrollment(5, "2026-12-05")],
      }),
      "droplet",
    ],
    [
      "standalone droplet older than the voyage",
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-05" }],
        enrollments: [enrollment(5, "2026-12-01")],
      }),
      "voyage",
    ],
    [
      "tie goes to the voyage",
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-05" }],
        enrollments: [enrollment(5, "2026-12-05")],
      }),
      "voyage",
    ],
    [
      "finished droplet is ignored",
      input({
        enrollments: [enrollment(5, "2026-12-05", 1, { isComplete: true })],
      }),
      null,
    ],
    [
      "not-started droplet is ignored",
      input({ enrollments: [enrollment(5, "2026-12-05", 0)] }),
      null,
    ],
    [
      "finished voyage is ignored",
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-01" }],
        completedNodeIds: [100, 101],
      }),
      null,
    ],
    [
      "voyage missing from the published list is ignored",
      input({
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-01" }],
      }),
      null,
    ],
  ])("%s", (_name, hero, kind) => {
    expect(pickHero(hero)?.kind ?? null).toBe(kind);
  });

  it("builds the resume link for a droplet", () => {
    const hero = pickHero(
      input({ enrollments: [enrollment(5, "2026-12-02")] }),
    );
    expect(hero).toMatchObject({ kind: "droplet", href: "/d/d5/l52" });
  });

  it("suggests a voyage when nothing is in progress", () => {
    const hero = pickHero(input({ voyages: [V1], focusAreas: ["technical"] }));
    expect(hero).toMatchObject({ kind: "suggested", matched: true });
  });

  it("does not match when focus areas differ", () => {
    const hero = pickHero(input({ voyages: [V1], focusAreas: ["personal"] }));
    expect(hero).toMatchObject({ kind: "suggested", matched: false });
  });

  it("never suggests a voyage the student is enrolled in", () => {
    const hero = pickHero(
      input({
        voyages: [V1],
        voyageEnrollments: [{ voyageId: 1, enrolledAt: "2026-12-01" }],
        completedNodeIds: [100, 101],
      }),
    );
    expect(hero).toBeNull();
  });

  it("returns null with no voyages", () => {
    expect(pickHero(input())).toBeNull();
  });
});

describe("suggestVoyage", () => {
  const base = { enrolledVoyageIds: [], focusAreas: [] as FocusArea[] };

  it("prefers focus-area overlap over popularity", () => {
    const personal = voyage(2, [21], "personal");
    const popular = voyage(3, [31], "technical");
    const pick = suggestVoyage([popular, personal], {
      ...base,
      focusAreas: ["personal"],
      completions: new Map([[31, 99]]),
    });
    expect(pick?.voyage.id).toBe(2);
  });

  it("falls back to popularity, then name", () => {
    const a = voyage(2, [21], "technical", "Alpha");
    const b = voyage(3, [31], "technical", "Beta");
    const c = voyage(4, [41], "technical", "Gamma");
    const pick = suggestVoyage([a, b, c], {
      ...base,
      completions: new Map([[41, 5]]),
    });
    expect(pick).toMatchObject({ voyage: { id: 4 }, matched: false });
    expect(
      suggestVoyage([b, a], { ...base, completions: new Map() })?.voyage.id,
    ).toBe(2);
  });
});
