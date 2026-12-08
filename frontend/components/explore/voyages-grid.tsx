"use client";

import { Voyage } from "@/types";
import { IconMap } from "@tabler/icons-react";
import { VoyageCard } from "@/components/voyages/voyage-card";
import { ResultCount } from "@/components/explore/result-count";
import { NoResults } from "@/components/explore/no-results";
import { useSearch } from "@/contexts/SearchContext";
import { useSortKey } from "@/hooks/use-sort-key";
import { playlistSorting } from "@/lib/globals";

interface VoyagesGridProps {
  voyages: Voyage[];
}

/** Voyages use the same toolbar as the other tabs: search by name, A–Z or Z–A. */
export function VoyagesGrid({ voyages }: VoyagesGridProps) {
  const { searchQuery } = useSearch();
  const sortKey = useSortKey("name:asc", playlistSorting);
  const shown = (voyages ?? [])
    .filter((voyage) =>
      voyage.name.toLowerCase().includes(searchQuery.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sortKey === "name:desc"
        ? b.name.localeCompare(a.name)
        : a.name.localeCompare(b.name),
    );

  if (shown.length === 0) {
    return (
      <>
        <ResultCount count={0} type="voyages" />
        <NoResults
          icon={<IconMap className="text-muted h-7 w-7" stroke={1.5} />}
          title="No voyages available"
          message="There are no published voyages available at this time."
        />
      </>
    );
  }

  return (
    <>
      <ResultCount count={shown.length} type="voyages" />
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((voyage) => (
          <VoyageCard key={voyage.id} voyage={voyage} />
        ))}
      </div>
    </>
  );
}
