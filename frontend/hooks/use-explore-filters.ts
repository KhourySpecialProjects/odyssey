"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { useSearch } from "@/contexts/SearchContext";
import { FACET_PARAMS, splitParam } from "@/lib/explore-filters";

/**
 * Explore's filters live in the URL (?focusArea=a,b&tags=x&q=...), so Back and
 * shared links keep them. Facets re-render the server page; `q` and `sort` are
 * mirrored client-side by Search and Sort (ODY-865).
 */
export function useExploreFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { searchQuery, setSearchQuery } = useSearch();
  const [pending, startTransition] = useTransition();

  const selected: Record<string, string[]> = Object.fromEntries(
    FACET_PARAMS.map((name) => [name, splitParam(searchParams?.get(name))]),
  );
  const hasFacets = FACET_PARAMS.some((name) => selected[name].length > 0);

  const push = (params: URLSearchParams) => {
    // New results start again at page 1 (ODY-865)
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname);
    });
  };

  const setFacet = (name: string, values: string[]) => {
    const params = new URLSearchParams(searchParams ?? undefined);
    if (values.length > 0) params.set(name, values.join(","));
    else params.delete(name);
    push(params);
  };

  const clearAll = () => {
    const params = new URLSearchParams(searchParams ?? undefined);
    [...FACET_PARAMS, "q"].forEach((name) => params.delete(name));
    setSearchQuery("");
    push(params);
  };

  return {
    selected,
    searchQuery,
    setSearchQuery,
    hasActive: hasFacets || searchQuery !== "",
    pending,
    setFacet,
    clearAll,
  };
}
