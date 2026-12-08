import "server-only";

/**
 * Explore's voyage reads (ODY-1035). NOT a "use server" file: these are only
 * called while rendering the Explore page.
 */
import { fetchAPI } from "@/lib/utils";
import { CACHE_TAGS } from "@/lib/cache-tags";
import type { Voyage, VoyageNodeCompletion } from "@/types";

/** Published voyages with what the card needs: island titles, focus areas and the tags their tones come from. */
export async function getExploreVoyages(): Promise<Voyage[]> {
  return await fetchAPI<Voyage[]>("/voyages", {
    urlParams: {
      filters: {
        status: { $eq: "published" },
        isArchived: { $eq: false },
      },
      populate: {
        voyage_nodes: {
          fields: [
            "id",
            "isMainPath",
            "branchType",
            "orderIndex",
            "label",
            "nodeType",
            "claimStatus",
          ],
          populate: {
            playlist: {
              fields: ["id", "slug", "name"],
              populate: {
                droplets: {
                  fields: ["id", "focusArea"],
                  populate: { tags: { fields: ["slug", "name"] } },
                },
              },
            },
            droplet: {
              fields: ["id", "slug", "name", "status", "focusArea"],
              populate: { tags: { fields: ["slug", "name"] } },
            },
            parentNode: { fields: ["id"] },
          },
        },
      },
      sort: ["name:asc"],
      pagination: { pageSize: 100, page: 1 },
    },
    next: { tags: [CACHE_TAGS.voyages], revalidate: 900 },
  });
}

/**
 * Ids of the voyage nodes this user has completed, across every voyage, in one
 * request (the cards must not each ask for their own).
 */
export async function getUserCompletedVoyageNodeIds(
  authorizedUserId: number,
): Promise<number[]> {
  const completions = await fetchAPI<VoyageNodeCompletion[]>(
    "/voyage-node-completions",
    {
      urlParams: {
        filters: { authorizedUser: { id: { $eq: authorizedUserId } } },
        populate: { voyageNode: { fields: ["id"] } },
        pagination: { pageSize: 250, page: 1 },
      },
      next: {
        tags: [CACHE_TAGS.voyageEnrollments(authorizedUserId)],
        revalidate: 900,
      },
    },
  );
  return completions
    .map((c) => c.voyageNode?.id)
    .filter((id): id is number => id !== undefined);
}
