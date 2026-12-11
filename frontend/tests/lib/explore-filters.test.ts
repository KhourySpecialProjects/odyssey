import {
  splitParam,
  toChips,
  withFacetCounts,
  type FacetItem,
} from "@/lib/explore-filters";

const definitions = [
  {
    name: "focusArea",
    label: "Focus Area",
    options: [
      { label: "Personal", value: "personal" },
      { label: "Technical", value: "technical" },
    ],
  },
  {
    name: "type",
    label: "Type",
    options: [
      { label: "Skill", value: "skill" },
      { label: "Knowledge", value: "knowledge" },
    ],
  },
  { name: "tags", label: "Tags", options: [{ label: "Python", value: "py" }] },
];
const item = (overrides: FacetItem = {}): FacetItem => ({
  focusArea: "technical",
  type: "skill",
  tags: [],
  ...overrides,
});
const counts = (facets: ReturnType<typeof withFacetCounts>, name: string) =>
  Object.fromEntries(
    facets.find((f) => f.name === name)!.options.map((o) => [o.value, o.count]),
  );

describe("withFacetCounts", () => {
  const items = [
    item({ tags: [{ slug: "py" }] }),
    item({ focusArea: "personal", type: "knowledge" }),
  ];

  it("counts each option over all items when nothing is chosen", () => {
    const facets = withFacetCounts(definitions, items, {});
    expect(counts(facets, "focusArea")).toEqual({ personal: 1, technical: 1 });
    expect(counts(facets, "tags")).toEqual({ py: 1 });
  });

  it("respects other facets' choices but not its own", () => {
    const facets = withFacetCounts(definitions, items, {
      type: ["skill"],
      focusArea: ["personal"],
    });
    // Only "skill" droplets count for focus area, whatever focus area is chosen
    expect(counts(facets, "focusArea")).toEqual({ personal: 0, technical: 1 });
    // Only "personal" droplets count for type
    expect(counts(facets, "type")).toEqual({ skill: 0, knowledge: 1 });
  });
});

describe("splitParam", () => {
  it.each([
    [null, []],
    ["", []],
    ["a", ["a"]],
    ["a,b,", ["a", "b"]],
  ])("splits %p into %p", (value, expected) => {
    expect(splitParam(value)).toEqual(expected);
  });
});

describe("toChips", () => {
  it("labels chosen values, falling back to the raw value for a stale one", () => {
    expect(
      toChips(definitions, { focusArea: ["technical"], tags: ["gone"] }),
    ).toEqual([
      { param: "focusArea", value: "technical", label: "Technical" },
      { param: "tags", value: "gone", label: "gone" },
    ]);
  });
});
