"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useSearch } from "@/contexts/SearchContext";
import { SearchBar } from "@/components/admin/search-bar";

const PLACEHOLDERS: Record<string, string> = {
  droplets: "Search droplets",
  playlists: "Search playlists",
  voyages: "Search voyages",
};

// Typing a "/" in these must stay a "/"
const TYPING_TARGET = "input, textarea, select, [contenteditable]";

export function Search() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { searchQuery, setSearchQuery } = useSearch();
  const inputRef = useRef<HTMLInputElement>(null);
  const contentType = searchParams.get("contentType") ?? "droplets";

  // "/" jumps to the search field, like on GitHub
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as Element | null;
      if (target?.closest?.(TYPING_TARGET)) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const params = new URLSearchParams(searchParams);
      if (searchQuery) {
        params.set("q", searchQuery);
      } else {
        params.delete("q");
      }
      // Filtering happens client-side, so only mirror the query into the URL:
      // skip no-op updates (e.g. on mount) and avoid a server render.
      const query = params.toString();
      if (query === searchParams.toString()) return;
      window.history.replaceState(
        null,
        "",
        query ? `${pathname}?${query}` : pathname,
      );
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, pathname, searchParams]);

  const onChange = (value: string) => {
    setSearchQuery(value);
    // New results start again at page 1 (ODY-865). Done now, not after the
    // debounce, so the grid never shows a clamped page of the new results.
    if (searchParams.has("page")) {
      const params = new URLSearchParams(searchParams);
      params.delete("page");
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        query ? `${pathname}?${query}` : pathname,
      );
    }
  };

  return (
    <SearchBar
      ref={inputRef}
      placeholder={PLACEHOLDERS[contentType] ?? PLACEHOLDERS.droplets}
      value={searchQuery}
      onChange={(e) => onChange(e.target.value)}
      aria-keyshortcuts="/"
      className="w-full md:max-w-[560px] md:flex-1"
      inputClassName="h-9 pr-9"
      end={
        searchQuery ? null : (
          <kbd
            aria-hidden="true"
            className="text-muted pointer-events-none absolute right-3 rounded border px-1.5 font-mono text-xs"
          >
            /
          </kbd>
        )
      }
    />
  );
}
