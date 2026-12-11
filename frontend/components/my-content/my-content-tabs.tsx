"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Droplet, Playlist, Voyage } from "@/types";
import { TabLinks } from "@/components/ui/tabs";
import { useEffect, useMemo } from "react";
import { MyContentToolbar } from "@/components/my-content/my-content-toolbar";
import { CreatorTable } from "@/components/my-content/creator-table";
import { TAB_ALLOWED_PARAMS } from "@/components/my-content/sort-filter-options";

interface MyContentTabsProps {
  droplets: Droplet[];
  playlists: Playlist[];
  voyages: Voyage[];
  showPlaylists: boolean;
  showVoyages: boolean;
  /** @deprecated unused since the table; kept so callers need no change */
  currentUserId?: number;
}

const tabs = [
  { id: "droplets", label: "Droplets" },
  { id: "playlists", label: "Playlists" },
  { id: "voyages", label: "Voyages" },
] as const;

export function MyContentTabs({
  droplets,
  playlists,
  voyages,
  showPlaylists,
  showVoyages,
}: MyContentTabsProps) {
  const tabIds = tabs.map((t) => t.id);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawTab = searchParams.get("tab");
  const activeTab = tabIds.includes(rawTab as (typeof tabIds)[number])
    ? (rawTab as (typeof tabIds)[number])
    : "droplets";

  const visibleTabs = useMemo(
    () =>
      tabs.filter(
        (t) =>
          t.id === "droplets" ||
          (t.id === "playlists" && showPlaylists) ||
          (t.id === "voyages" && showVoyages),
      ),
    [showPlaylists, showVoyages],
  );

  useEffect(() => {
    const ids = visibleTabs.map((t) => t.id);
    if (!ids.includes(activeTab)) {
      const fallbackTab = (ids[0] ?? "droplets") as (typeof tabIds)[number];
      const allowed = TAB_ALLOWED_PARAMS[fallbackTab] ?? [];
      const params = new URLSearchParams();
      allowed.forEach((key) => {
        const value = searchParams.get(key);
        if (value !== null) params.set(key, value);
      });
      params.set("tab", fallbackTab);
      router.replace(`${pathname}?${params.toString()}`);
    }
  }, [activeTab, visibleTabs, searchParams, pathname, router]);

  const tabHref = (newTab: (typeof tabIds)[number]) => {
    const allowed = TAB_ALLOWED_PARAMS[newTab] ?? [];
    const params = new URLSearchParams(searchParams.toString());

    // Remove params not applicable to the new tab
    Array.from(params.keys()).forEach((key) => {
      if (!allowed.includes(key)) {
        params.delete(key);
      }
    });

    params.set("tab", newTab);
    return `${pathname}?${params.toString()}`;
  };

  return (
    <div className="w-full">
      <TabLinks
        aria-label="Content type"
        value={activeTab}
        items={visibleTabs.map((tab) => ({
          value: tab.id,
          label: tab.label,
          count:
            tab.id === "droplets"
              ? droplets.length
              : tab.id === "playlists"
                ? playlists.length
                : voyages.length,
          href: tabHref(tab.id),
        }))}
      />

      {/* Toolbar: search + filters + sort */}
      <div className="mt-4">
        <MyContentToolbar
          tab={activeTab as "droplets" | "playlists" | "voyages"}
        />
      </div>

      {/* Tab content */}
      <div className="mt-6">
        {activeTab === "droplets" && (
          <CreatorTable tab="droplets" droplets={droplets} />
        )}

        {activeTab === "playlists" && showPlaylists && (
          <CreatorTable tab="playlists" playlists={playlists} />
        )}

        {activeTab === "voyages" && showVoyages && (
          <CreatorTable tab="voyages" voyages={voyages} />
        )}
      </div>
    </div>
  );
}
