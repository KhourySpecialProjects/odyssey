"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useExploreFilters } from "@/hooks/use-explore-filters";

/**
 * Explore's no-results state (ODY-256). Offers "Clear filters" only when a
 * filter or search is active, so an empty catalog doesn't show it. Clearing
 * keeps the sort and the tab.
 */
export function NoResults({
  icon,
  title,
  message,
}: {
  icon: ReactNode;
  title: string;
  message?: string;
}) {
  const { hasActive, clearAll, searchQuery } = useExploreFilters();
  return (
    <EmptyState
      icon={icon}
      title={title}
      message={
        hasActive
          ? searchQuery
            ? `Nothing matches "${searchQuery}" with these filters.`
            : "There are no results that match those filters."
          : message
      }
      action={
        hasActive ? (
          <Button variant="outline" onClick={clearAll}>
            Clear filters
          </Button>
        ) : undefined
      }
    />
  );
}
