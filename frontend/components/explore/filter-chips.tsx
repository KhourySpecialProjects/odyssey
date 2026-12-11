"use client";

import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FilterChip } from "@/lib/explore-filters";

/** The chosen filters as removable chips, with a Clear all button. */
export function FilterChips({
  chips,
  onRemove,
  onClearAll,
}: {
  chips: FilterChip[];
  onRemove: (chip: FilterChip) => void;
  onClearAll: () => void;
}) {
  if (chips.length === 0) return null;
  return (
    <ul
      aria-label="Active filters"
      className="flex flex-wrap items-center gap-2"
    >
      {chips.map((chip) => (
        <li
          key={`${chip.param}:${chip.value}`}
          className="bg-subtle text-fg inline-flex h-8 items-center gap-1 rounded-full border pl-3 text-sm"
        >
          {chip.label}
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-full"
            aria-label={`Remove filter ${chip.label}`}
            onClick={() => onRemove(chip)}
          >
            <XIcon className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </li>
      ))}
      <li>
        <Button variant="link" size="sm" onClick={onClearAll}>
          Clear all
        </Button>
      </li>
    </ul>
  );
}
