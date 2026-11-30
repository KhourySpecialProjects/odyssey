"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { TabLinks } from "@/components/ui/tabs";
import { FACET_PARAMS } from "@/lib/explore-filters";

const hrefFor = (
  pathname: string,
  searchParams: URLSearchParams,
  value: string,
) => {
  const params = new URLSearchParams(searchParams);
  params.set("contentType", value);
  // The other tab has its own pages (ODY-865), facets and sort options. The
  // search carries over.
  [...FACET_PARAMS, "sort", "page"].forEach((name) => params.delete(name));
  return `${pathname}?${params.toString()}`;
};

export function ContentTypeSelector({
  droplets,
  playlists,
  voyages,
}: {
  droplets: number;
  playlists: number;
  voyages?: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const items = [
    { value: "droplets", label: "Droplets", count: droplets },
    { value: "playlists", label: "Playlists", count: playlists },
    { value: "voyages", label: "Voyages", count: voyages },
  ];
  // Unknown values fall back to droplets, matching the Explore page
  const requested = searchParams.get("contentType");
  const current = items.some((item) => item.value === requested)
    ? (requested as string)
    : "droplets";

  return (
    <TabLinks
      aria-label="Content type"
      value={current}
      items={items.map((item) => ({
        ...item,
        href: hrefFor(pathname, searchParams, item.value),
      }))}
    />
  );
}
