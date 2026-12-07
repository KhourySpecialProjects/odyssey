import { assignable } from "@/lib/group-assign";

const droplets = [
  { id: 1, name: "Joins in SQL", focusArea: "technical" as const },
  { id: 2, name: "Interviewing", focusArea: "professional" as const },
  { id: 3, name: "Intro to SQL", focusArea: "technical" as const },
];
const playlists = [
  { id: 7, name: "Databases", droplets: [{ focusArea: "technical" as const }] },
  { id: 8, name: "Career", droplets: [{ focusArea: "professional" as const }] },
];
const none = { query: "", focus: "all" as const, exclude: new Set<string>() };
const ids = (items: { id: number }[]) => items.map((item) => item.id);

describe("assignable (ODY-1010)", () => {
  it.each([
    ["everything, A–Z", none, [2, 3, 1]],
    ["a search, ignoring case", { ...none, query: "sql" }, [3, 1]],
    ["a focus area", { ...none, focus: "professional" as const }, [2]],
    [
      "minus what's assigned",
      { ...none, exclude: new Set(["droplet-3", "playlist-1"]) },
      [2, 1],
    ],
  ])("keeps %s", (_label, filters, expected) => {
    expect(ids(assignable("droplet", droplets, filters))).toEqual(expected);
  });

  it("matches a playlist by its droplets' focus areas", () => {
    expect(
      ids(assignable("playlist", playlists, { ...none, focus: "technical" })),
    ).toEqual([7]);
  });
});
