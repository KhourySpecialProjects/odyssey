"use client";

import { useQueryState } from "nuqs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontalIcon } from "lucide-react";
import { SearchBar } from "@/components/admin/search-bar";
import { Filter } from "@/components/explore/filter";
import { Sort } from "@/components/explore/sort";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  dropletCreatorSorting,
  playlistCreatorSorting,
  voyageCreatorSorting,
  DROPLET_CREATOR_FILTERS,
  PLAYLIST_CREATOR_FILTERS,
  VOYAGE_CREATOR_FILTERS,
  CREATOR_DEFAULT_SORT,
  STATUS_SEGMENTS,
  parseStatusParam,
} from "@/components/my-content/sort-filter-options";

interface MyContentToolbarProps {
  tab: "droplets" | "playlists" | "voyages";
}

export function MyContentToolbar({ tab }: MyContentToolbarProps) {
  const [q, setQ] = useQueryState("q", { defaultValue: "", throttleMs: 300 });
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = parseStatusParam(searchParams.get("status"));

  const sortOptions =
    tab === "droplets"
      ? dropletCreatorSorting
      : tab === "playlists"
        ? playlistCreatorSorting
        : voyageCreatorSorting;

  const filterDefs =
    tab === "droplets"
      ? DROPLET_CREATOR_FILTERS
      : tab === "playlists"
        ? PLAYLIST_CREATOR_FILTERS
        : VOYAGE_CREATOR_FILTERS;

  const setStatus = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") params.delete("status");
    else params.set("status", value);
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Filter by status"
        className="bg-subtle inline-flex max-w-full flex-wrap gap-1 rounded-lg p-1"
      >
        {STATUS_SEGMENTS.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={active === s.value}
            onClick={() => setStatus(s.value)}
            className={cn(
              "text-muted hover:text-fg focus-visible:outline-focus h-7 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2",
              "aria-pressed:bg-raised aria-pressed:text-ink aria-pressed:shadow-sm",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <SearchBar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search..."
        className="w-full md:w-64"
        inputClassName="h-9"
      />

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1">
            <SlidersHorizontalIcon aria-hidden="true" className="h-4 w-4" />
            More filters
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="flex w-auto flex-wrap gap-2">
          {filterDefs
            .filter((f) => f.name !== "status")
            .map((f) => (
              <Filter
                key={f.name}
                name={f.name}
                label={f.label}
                options={f.options}
              />
            ))}
        </PopoverContent>
      </Popover>

      <Sort options={sortOptions} defaultValue={CREATOR_DEFAULT_SORT} />
    </div>
  );
}
