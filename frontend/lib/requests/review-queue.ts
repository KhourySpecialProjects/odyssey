import "server-only";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { fetchAPI } from "@/lib/utils";

/**
 * How many droplets wait in the review queue, for the top bar's Review count
 * (ODY-1001). Same filter as getInReviewDroplets; submitForReview and the
 * review actions flush the droplets tag, so the count stays current.
 */
export async function getReviewQueueCount(): Promise<number> {
  const res = await fetchAPI<{ meta?: { pagination?: { total?: number } } }>(
    "/droplets",
    {
      urlParams: {
        filters: { inReview: true, status: "draft" },
        fields: ["id"],
        pagination: { page: 1, pageSize: 1 },
      },
      flattenResponse: false,
      next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
    },
  );
  return res?.meta?.pagination?.total ?? 0;
}
