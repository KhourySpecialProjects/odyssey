"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SortFilterItem } from "@/lib/globals";
import { ArrowUpDownIcon } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

export function Sort({
  options,
  defaultValue,
  className,
}: {
  options: SortFilterItem[];
  defaultValue: SortFilterItem;
  className?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedValue = searchParams.get("sort") || defaultValue.slug;

  const updateQueryString = (value: string) => {
    const params = new URLSearchParams(searchParams);
    // Always set the param (even for the default) so client grids can tell a
    // user choice from the server-rendered sort; see useSortKey.
    params.set("sort", value);
    // A new order starts again at page 1 (ODY-865)
    params.delete("page");
    // Grids sort client-side, so update the URL without a server render.
    window.history.pushState(null, "", `${pathname}?${params.toString()}`);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={className}
          before={<ArrowUpDownIcon className="h-4 w-4" aria-hidden />}
        >
          Sort: {options.find((item) => item.slug === selectedValue)?.label}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent>
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={selectedValue}
          onValueChange={updateQueryString}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.slug} value={option.slug}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
