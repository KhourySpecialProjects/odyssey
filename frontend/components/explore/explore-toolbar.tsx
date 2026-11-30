"use client";

import { Loader2Icon } from "lucide-react";
import { Search } from "@/components/explore/search";
import { Sort } from "@/components/explore/sort";
import { FacetFilter } from "@/components/explore/facet-filter";
import { FilterChips } from "@/components/explore/filter-chips";
import { useExploreFilters } from "@/hooks/use-explore-filters";
import { toChips, type Facet, type FilterChip } from "@/lib/explore-filters";
import { defaultSort, type SortFilterItem } from "@/lib/globals";

/**
 * The one filter bar for the Droplets, Playlists and Voyages tabs (ODY-256):
 * search, the tab's facets (none for playlists and voyages), sort, then the
 * chosen filters as chips.
 */
export function ExploreToolbar({
  facets,
  sortOptions,
}: {
  facets: Facet[];
  sortOptions: SortFilterItem[];
}) {
  const { selected, searchQuery, pending, setFacet, setSearchQuery, clearAll } =
    useExploreFilters();

  const chips: FilterChip[] = [
    ...toChips(facets, selected),
    ...(searchQuery
      ? [{ param: "q", value: searchQuery, label: `Search: ${searchQuery}` }]
      : []),
  ];

  const remove = (chip: FilterChip) =>
    chip.param === "q"
      ? setSearchQuery("")
      : setFacet(
          chip.param,
          selected[chip.param].filter((v) => v !== chip.value),
        );

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <Search />
        <div className="flex flex-1 flex-row flex-wrap items-center justify-end gap-2">
          {pending && (
            <span
              role="status"
              className="text-muted flex items-center gap-1 text-sm"
            >
              <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden />
              Updating
            </span>
          )}
          {facets.map((facet) => (
            <FacetFilter
              key={facet.name}
              facet={facet}
              selected={selected[facet.name] ?? []}
              onChange={(values) => setFacet(facet.name, values)}
            />
          ))}
          <Sort options={sortOptions} defaultValue={defaultSort} />
        </div>
      </div>
      <FilterChips chips={chips} onRemove={remove} onClearAll={clearAll} />
    </div>
  );
}
