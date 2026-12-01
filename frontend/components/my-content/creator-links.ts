import type { Droplet, Voyage } from "@/types";

/** Maps each droplet id to its Create-list href: drafts open, published open their edit copy if any. */
export function dropletDraftHrefs(droplets: Droplet[]): Map<number, string> {
  const latestCopy = new Map<number, Droplet>();
  for (const d of droplets) {
    if (d.status === "published" || d.originalDropletId == null) continue;
    const current = latestCopy.get(d.originalDropletId);
    // Strapi timestamps are uniform ISO-8601, so string comparison orders them.
    if (!current || (d.updatedAt ?? "") > (current.updatedAt ?? "")) {
      latestCopy.set(d.originalDropletId, d);
    }
  }

  const hrefs = new Map<number, string>();
  for (const d of droplets) {
    if (d.status !== "published") {
      hrefs.set(d.id, `/draft/d/${d.slug}`);
      continue;
    }
    const copy = latestCopy.get(d.id);
    hrefs.set(d.id, copy ? `/draft/d/${copy.slug}` : `/d/${d.slug}`);
  }
  return hrefs;
}

export function voyageDraftHref(voyage: Pick<Voyage, "slug">): string {
  return `/draft/v/${voyage.slug}`;
}
