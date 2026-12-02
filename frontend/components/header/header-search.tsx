"use client";

import { Search as SearchIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { NavItem } from "@/types";

/** True when the key press is typing into a field, so "/" must not open search. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/** Explore has its own search box, so the shortcuts focus that one there. */
function focusPageSearch(): boolean {
  const input = document.querySelector<HTMLInputElement>(
    'main input[type="search"]',
  );
  input?.focus();
  return !!input;
}

/**
 * The top bar's search (ODY-1001): ⌘K / Ctrl+K or "/" opens it from any page.
 * It searches Explore (`/explore?q=`) or jumps to one of the bar's pages. On
 * Explore the button is hidden and the shortcuts focus Explore's own box.
 */
export function HeaderSearch({ links }: { links: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [modKey, setModKey] = useState("⌘");
  const router = useRouter();
  const pathname = usePathname();
  const onExplore = pathname.startsWith("/explore");

  const openSearch = useCallback(() => {
    if (onExplore && focusPageSearch()) return;
    setOpen(true);
  }, [onExplore]);

  useEffect(() => {
    if (!/Mac|iPhone|iPad/.test(navigator.platform)) setModKey("Ctrl ");
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const cmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      const slash =
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTypingTarget(e.target);
      if (!cmdK && !slash) return;
      e.preventDefault();
      openSearch();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openSearch]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  };

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const term = query.trim();

  return (
    <>
      {!onExplore && (
        <Button
          variant="outline"
          size="sm"
          before={<SearchIcon aria-hidden />}
          onClick={() => setOpen(true)}
          aria-keyshortcuts="Meta+K Control+K /"
        >
          <span className="max-lg:sr-only">Search</span>
          <kbd
            aria-hidden="true"
            className="border-strong bg-subtle text-meta text-muted ml-1 hidden rounded-md border px-1.5 font-sans lg:inline"
          >
            {modKey}K
          </kbd>
        </Button>
      )}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="overflow-hidden p-0">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">
            Search Explore, or go to a page.
          </DialogDescription>
          <Command>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search droplets, voyages and playlists"
            />
            <CommandList>
              {term && (
                <CommandGroup heading="Search">
                  <CommandItem
                    value={`search ${term}`}
                    onSelect={() =>
                      go(`/explore?q=${encodeURIComponent(term)}`)
                    }
                  >
                    <SearchIcon aria-hidden className="mr-2" />
                    Search Explore for &ldquo;{term}&rdquo;
                  </CommandItem>
                </CommandGroup>
              )}
              <CommandGroup heading="Go to">
                {links.map((link) => (
                  <CommandItem
                    key={link.href}
                    value={link.label}
                    onSelect={() => go(link.href)}
                  >
                    {link.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
