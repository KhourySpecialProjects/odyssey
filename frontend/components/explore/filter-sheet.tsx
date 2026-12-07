"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { FACET_SEARCH_MIN_OPTIONS, type Facet } from "@/lib/explore-filters";
import { cn } from "@/lib/utils";

// Same dots as the desktop FacetFilter. Full class names so Tailwind generates them.
const FOCUS_AREA_DOT: Record<string, string> = {
  technical: "bg-fa-technical",
  professional: "bg-fa-professional",
  personal: "bg-fa-personal",
};

// Tailwind `sm`: the Filters button is hidden from here up, so a sheet left
// open across this width has nothing to reopen it.
const SM_QUERY = "(min-width: 640px)";

/** How many filter values are chosen across all facets (what "Filters (n)" shows). */
export const countActiveFilters = (selected: Record<string, string[]>) =>
  Object.values(selected).reduce((total, values) => total + values.length, 0);

/** Label for the sheet's apply button. */
export const showLabel = (count?: number) =>
  count === undefined
    ? "Show droplets"
    : `Show ${count} ${count === 1 ? "droplet" : "droplets"}`;

function FacetSection({
  facet,
  selected,
  onChange,
}: {
  facet: Facet;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const searchable = facet.options.length > FACET_SEARCH_MIN_OPTIONS;
  const needle = search.trim().toLowerCase();
  const visible = facet.options.filter((option) =>
    option.label.toLowerCase().includes(needle),
  );
  const headingId = `filter-sheet-${facet.name}`;

  const toggle = (value: string) =>
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );

  return (
    <section aria-labelledby={headingId} className="py-2">
      <h3 id={headingId} className="text-muted px-1 text-sm font-medium">
        {facet.label}
        {selected.length > 0 && ` (${selected.length})`}
      </h3>
      {searchable && (
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`Search ${facet.label.toLowerCase()}`}
          aria-label={`Search ${facet.label}`}
          className="bg-surface text-fg placeholder:text-subtle focus-visible:outline-focus mt-2 h-11 w-full rounded-md border px-3 text-sm focus-visible:outline focus-visible:outline-2"
        />
      )}
      <div role="group" aria-labelledby={headingId} className="mt-1">
        {visible.map((option) => {
          const isSelected = selected.includes(option.value);
          // No results stays visible but disabled, unless chosen (so it can be unchosen)
          const disabled = option.count === 0 && !isSelected;
          return (
            <button
              key={option.value}
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              aria-disabled={disabled || undefined}
              onClick={() => !disabled && toggle(option.value)}
              className={cn(
                "text-fg focus-visible:outline-focus flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2",
                disabled
                  ? "text-subtle cursor-not-allowed opacity-55"
                  : "hover:bg-subtle",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border",
                  isSelected
                    ? "bg-accent text-on-accent border-transparent"
                    : "border-strong",
                )}
              >
                {isSelected && <CheckIcon className="h-3.5 w-3.5" />}
              </span>
              {facet.name === "focusArea" && FOCUS_AREA_DOT[option.value] && (
                <span
                  aria-hidden
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    FOCUS_AREA_DOT[option.value],
                  )}
                />
              )}
              <span className="flex-1 truncate">{option.label}</span>
              <span className="text-muted text-xs tabular-nums">
                {option.count}
              </span>
            </button>
          );
        })}
        {visible.length === 0 && (
          <p className="text-muted px-2 py-3 text-center text-sm">
            No matching options
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * The phone version of the Explore facets (ODY-1008): a "Filters (n)" button,
 * shown below `sm` only, that opens a bottom sheet with the same controls as
 * the desktop bar. Choices go through `onChange`, so the URL updates exactly as
 * it does on desktop. "Show N droplets" just closes the sheet: filters apply as
 * they are chosen.
 */
export function FilterSheet({
  facets,
  selected,
  onChange,
  onClearAll,
  hasActive,
  resultCount,
}: {
  facets: Facet[];
  selected: Record<string, string[]>;
  onChange: (name: string, values: string[]) => void;
  onClearAll: () => void;
  /** Any filter or search chosen, i.e. when Clear all has something to clear. */
  hasActive: boolean;
  resultCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const active = countActiveFilters(selected);

  useEffect(() => {
    if (!open || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(SM_QUERY);
    const onChangeQuery = () => query.matches && setOpen(false);
    query.addEventListener("change", onChangeQuery);
    return () => query.removeEventListener("change", onChangeQuery);
  }, [open]);

  return (
    <>
      <Button
        ref={triggerRef}
        variant="outline"
        size="sm"
        className="sm:hidden"
        aria-haspopup="dialog"
        aria-pressed={active > 0}
        before={<SlidersHorizontalIcon aria-hidden />}
        onClick={() => setOpen(true)}
      >
        {active > 0 ? `Filters (${active})` : "Filters"}
      </Button>

      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title="Filters"
        returnFocusRef={triggerRef}
        footer={
          <>
            {hasActive && (
              <Button variant="outline" onClick={onClearAll}>
                Clear all
              </Button>
            )}
            <Button onClick={() => setOpen(false)}>
              {showLabel(resultCount)}
            </Button>
          </>
        }
      >
        <div className="-mx-1 max-h-[55vh] overflow-y-auto px-1">
          {facets.map((facet) => (
            <FacetSection
              key={facet.name}
              facet={facet}
              selected={selected[facet.name] ?? []}
              onChange={(values) => onChange(facet.name, values)}
            />
          ))}
        </div>
      </ResponsiveDialog>
    </>
  );
}
