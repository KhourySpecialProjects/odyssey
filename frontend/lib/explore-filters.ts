import type { FilterOption } from "@/lib/globals";

/** URL params that narrow Explore's droplet list. `sort` and `contentType` are not filters. */
export const FACET_PARAMS = ["focusArea", "type", "difficulty", "tags"];

/** Only a facet with more options than this gets its own search box. */
export const FACET_SEARCH_MIN_OPTIONS = 8;

export type FacetOption = FilterOption & { count: number };
export type Facet = { name: string; label: string; options: FacetOption[] };
export type FacetDefinition = {
  name: string;
  label: string;
  options: FilterOption[];
};

/** The fields of a droplet that the facets look at. */
export type FacetItem = {
  focusArea?: string;
  type?: string;
  difficulty?: string;
  tags?: { slug: string }[];
};

export const splitParam = (value?: string | null): string[] =>
  value ? value.split(",").filter(Boolean) : [];

const valuesOf = (item: FacetItem, facet: string): string[] => {
  if (facet === "tags") return (item.tags ?? []).map((tag) => tag.slug);
  const value = item[facet as "focusArea" | "type" | "difficulty"];
  return value ? [value] : [];
};

/**
 * Result count for every facet option, given what is already chosen. An
 * option's count ignores its own facet's choice (so picking "Skill" doesn't
 * zero "Knowledge") but respects every other facet, so a count is what you
 * would get after clicking it.
 */
export function withFacetCounts(
  definitions: FacetDefinition[],
  items: FacetItem[],
  selected: Record<string, string[]>,
): Facet[] {
  return definitions.map((facet) => {
    const others = items.filter((item) =>
      definitions.every(
        (other) =>
          other.name === facet.name ||
          !selected[other.name]?.length ||
          valuesOf(item, other.name).some((v) =>
            selected[other.name].includes(v),
          ),
      ),
    );
    return {
      ...facet,
      options: facet.options.map((option) => ({
        ...option,
        count: others.filter((item) =>
          valuesOf(item, facet.name).includes(option.value),
        ).length,
      })),
    };
  });
}

/** A removable chip for one chosen filter value. */
export type FilterChip = { param: string; value: string; label: string };

export function toChips(
  facets: FacetDefinition[],
  selected: Record<string, string[]>,
): FilterChip[] {
  return facets.flatMap((facet) =>
    (selected[facet.name] ?? []).map((value) => ({
      param: facet.name,
      value,
      // A stale or hand-edited value still gets a chip, so it can be removed
      label: facet.options.find((o) => o.value === value)?.label ?? value,
    })),
  );
}
