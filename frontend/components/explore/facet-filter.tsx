"use client";

import { useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FACET_SEARCH_MIN_OPTIONS, type Facet } from "@/lib/explore-filters";
import { cn } from "@/lib/utils";

// Full class names so Tailwind generates them
const FOCUS_AREA_DOT: Record<string, string> = {
  technical: "bg-fa-technical",
  professional: "bg-fa-professional",
  personal: "bg-fa-personal",
};

const OPTION_SELECTOR = '[role="option"]:not([aria-disabled="true"])';

/**
 * One facet of the Explore filter bar: a popover listbox whose options show
 * their result count. An option with no results stays visible but disabled,
 * unless it is already chosen (so it can still be unchosen). Arrow keys move
 * between options, Space or Enter toggles one. Only a facet with more than
 * eight options (Tags) gets a search box.
 */
export function FacetFilter({
  facet,
  selected,
  onChange,
}: {
  facet: Facet;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const searchable = facet.options.length > FACET_SEARCH_MIN_OPTIONS;

  const visible = facet.options.filter((option) =>
    option.label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const isDisabled = (option: Facet["options"][number]) =>
    option.count === 0 && !selected.includes(option.value);

  const toggle = (value: string) =>
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );

  const options = () =>
    Array.from(
      listRef.current?.querySelectorAll<HTMLElement>(OPTION_SELECTOR) ?? [],
    );

  const onListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = options();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    };
    if (event.key === "ArrowDown") move(current + 1);
    else if (event.key === "ArrowUp") move(current === -1 ? -1 : current - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(-1);
    else if ((event.key === " " || event.key === "Enter") && current !== -1) {
      event.preventDefault();
      items[current].click();
    }
  };

  return (
    <Popover onOpenChange={(open) => !open && setSearch("")}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={selected.length > 0}
          after={<ChevronDownIcon className="h-4 w-4" aria-hidden />}
        >
          {facet.label}
          {selected.length > 0 && (
            <span className="bg-accent-soft text-accent-text rounded-full px-2 text-xs">
              {selected.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        className="w-60 p-1"
        align="start"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const first =
            listRef.current?.querySelector<HTMLElement>(
              '[role="option"][aria-selected="true"]',
            ) ?? options()[0];
          if (searchable) {
            listRef.current?.parentElement
              ?.querySelector<HTMLInputElement>("input")
              ?.focus();
          } else first?.focus();
        }}
      >
        {searchable && (
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                options()[0]?.focus();
              }
            }}
            placeholder={`Search ${facet.label.toLowerCase()}`}
            aria-label={`Search ${facet.label}`}
            className="bg-surface text-fg placeholder:text-subtle focus-visible:outline-focus mb-1 h-8 w-full rounded-md border px-2 text-sm focus-visible:outline focus-visible:outline-2"
          />
        )}
        <div
          ref={listRef}
          role="listbox"
          aria-multiselectable="true"
          aria-label={facet.label}
          onKeyDown={onListKeyDown}
          className="max-h-64 overflow-y-auto"
        >
          {visible.map((option) => {
            const isSelected = selected.includes(option.value);
            const disabled = isDisabled(option);
            return (
              <div
                key={option.value}
                role="option"
                tabIndex={disabled ? undefined : -1}
                aria-selected={isSelected}
                aria-disabled={disabled || undefined}
                onClick={() => !disabled && toggle(option.value)}
                className={cn(
                  "text-fg flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none",
                  disabled
                    ? "text-subtle cursor-not-allowed opacity-55"
                    : "hover:bg-subtle focus-visible:bg-subtle focus-visible:outline-focus cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
                    isSelected
                      ? "bg-accent text-on-accent border-transparent"
                      : "border-strong",
                  )}
                >
                  {isSelected && <CheckIcon className="h-3 w-3" />}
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
              </div>
            );
          })}
          {visible.length === 0 && (
            <p className="text-muted px-2 py-3 text-center text-sm">
              No matching options
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
