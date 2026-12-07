import { getTags } from "@/lib/requests/tag";
import type { FacetDefinition } from "@/lib/explore-filters";

/** The Tags facet's options. Counts come from `withFacetCounts`, like every facet. */
export async function getTagFacet(): Promise<FacetDefinition> {
  const tags = await getTags();
  return {
    name: "tags",
    label: "Tags",
    options: tags.map((tag) => ({ label: tag.name, value: tag.slug })),
  };
}
