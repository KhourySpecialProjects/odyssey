"use client";

import { Voyage } from "@/types";
import { useMemo } from "react";
import { IconMap } from "@tabler/icons-react";
import { VoyageContentCard } from "./voyage-content-card";
import { ResultCount } from "@/components/explore/result-count";
import { NoResults } from "@/components/explore/no-results";
import { useSearch } from "@/contexts/SearchContext";
import { useSortKey } from "@/hooks/use-sort-key";
import { playlistSorting } from "@/lib/globals";

interface VoyagesGridProps {
  voyages: Voyage[];
  /** Voyage-node ids the learner has completed. */
  completedNodeIds?: number[];
  /** Picked-badge emblem data URLs by droplet id. */
  emblemUrls?: Record<number, string>;
}

/** Voyages use the same toolbar as the other tabs: search by name, A–Z or Z–A. */
export function VoyagesGrid({
  voyages,
  completedNodeIds = [],
  emblemUrls = {},
}: VoyagesGridProps) {
  const completed = useMemo(
    () => new Set(completedNodeIds),
    [completedNodeIds],
  );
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
      <ul className="mt-4 grid grid-flow-row auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((voyage) => (
          <VoyageContentCard
            key={voyage.id}
            voyage={voyage}
            completedNodeIds={completed}
            emblemUrls={emblemUrls}
          />
        ))}
      </ul>
    </>
  );
}
