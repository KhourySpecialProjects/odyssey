import "server-only";

/**
 * Server-side voyage enrollment reads and helpers. NOT a "use server" file:
 * nothing here is a public endpoint, so none of it trusts a client. The
 * guarded actions in `voyage-enrollment.ts`, Server Components and other
 * server modules call it with ids they already checked (ODY-507). Do no auth
 * here; check before calling.
 */

import {
  Enrollment,
  VoyageEnrollment,
  VoyageNode,
  VoyageNodeCompletion,
} from "@/types";
import {
  fetchAPI,
  flattenAttributes,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import {
  resolveDocumentId,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
  type EntryRef,
} from "@/lib/strapi-document-id";
import { fetchAllPages } from "@/lib/strapi-pagination";

const STRAPI_API_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL || "http://localhost:1337";
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Fetches a single voyage enrollment for a specific user and voyage.
 * Returns null if no enrollment exists.
 */
export async function getVoyageEnrollment(
  authorizedUserId: number,
  voyageId: number,
): Promise<VoyageEnrollment | null> {
  const enrollments = await fetchAPI<VoyageEnrollment[]>(
    "/voyage-enrollments",
    {
      urlParams: {
        filters: {
          $and: [
            { authorizedUser: { id: { $eq: authorizedUserId } } },
            { voyage: { id: { $eq: voyageId } } },
          ],
        },
        fields: ["id", "enrolledAt", "completionPercentage"],
        pagination: { pageSize: 1, page: 1 },
      },
      next: {
        tags: [
          CACHE_TAGS.voyageEnrollments(authorizedUserId),
          CACHE_TAGS.allVoyageEnrollments,
        ],
        revalidate: 900,
      },
    },
  );

  return enrollments[0] || null;
}

/**
 * Fetches all voyage enrollments for a user, with voyage populated for dashboard display.
 */
export async function getVoyageEnrollmentsByUser(
  authorizedUserId: number,
): Promise<VoyageEnrollment[]> {
  return await fetchAPI<VoyageEnrollment[]>("/voyage-enrollments", {
    urlParams: {
      filters: {
        authorizedUser: { id: { $eq: authorizedUserId } },
      },
      fields: ["id", "enrolledAt", "completionPercentage"],
      populate: {
        voyage: {
          fields: ["id", "name", "slug"],
          populate: {
            voyage_nodes: {
              fields: ["id", "isMainPath"],
              populate: {
                playlist: {
                  fields: ["id"],
                  populate: { droplets: { fields: ["id"] } },
                },
              },
            },
          },
        },
      },
      pagination: { pageSize: 250, page: 1 },
    },
    next: {
      tags: [
        CACHE_TAGS.voyageEnrollments(authorizedUserId),
        CACHE_TAGS.allVoyageEnrollments,
      ],
      revalidate: 900,
    },
  });
}

/**
 * Fetches voyage enrollments for multiple members filtered to specific voyages
 * in a single paginated Strapi query. Used by the group progress grid.
 */
export async function getVoyageEnrollmentsForGroupMembers(
  memberIds: number[],
  voyageIds: number[],
): Promise<VoyageEnrollment[]> {
  if (memberIds.length === 0 || voyageIds.length === 0) return [];

  const pageSize = 250;
  let page = 1;
  let allEnrollments: VoyageEnrollment[] = [];

  while (true) {
    const enrollmentsPage = await fetchAPI<VoyageEnrollment[]>(
      "/voyage-enrollments",
      {
        urlParams: {
          filters: {
            $and: [
              { authorizedUser: { id: { $in: memberIds } } },
              { voyage: { id: { $in: voyageIds } } },
            ],
          },
          populate: {
            authorizedUser: { fields: ["id"] },
            voyage: { fields: ["id"] },
          },
          fields: ["id", "completionPercentage"],
          pagination: { page, pageSize },
        },
        next: {
          tags: [
            ...memberIds.map((id) => CACHE_TAGS.voyageEnrollments(id)),
            CACHE_TAGS.allVoyageEnrollments,
          ],
          revalidate: 900,
        },
      },
    );

    if (!enrollmentsPage || enrollmentsPage.length === 0) break;
    allEnrollments = allEnrollments.concat(enrollmentsPage);
    if (enrollmentsPage.length < pageSize) break;
    page++;
  }

  return allEnrollments;
}

/**
 * Enrolls a specific user in a voyage by ID.
 * Idempotent: if already enrolled, silently succeeds.
 * Used by group enrollment to enroll arbitrary members.
 */
export async function enrollInVoyageDirect(
  authorizedUserId: number,
  voyageId: number,
) {
  try {
    // Already enrolled stays a no-op, even if the voyage was unpublished since.
    const existing = await getVoyageEnrollment(authorizedUserId, voyageId);
    if (existing) {
      return { ok: true, error: null, data: existing };
    }

    // Draft guard (same as enrollInVoyage): only published voyages. The
    // caller (group enrollment) has already checked who may enroll whom.
    let voyage: { id: number; status: string } | null;
    try {
      voyage = await fetchAPI<{ id: number; status: string } | null>(
        `/voyages/${await resolveDocumentId("voyages", voyageId)}`,
        { urlParams: { fields: ["id", "status"] }, cache: "no-store" },
      );
    } catch (error) {
      if (!(error instanceof StrapiEntryNotFoundError)) throw error;
      voyage = null;
    }
    if (!voyage) {
      return { ok: false, error: "not_found", data: null };
    }
    if (voyage.status !== "published") {
      return { ok: false, error: "forbidden", data: null };
    }

    // Relation values are documentIds on Strapi v5
    let userDocId: string;
    let voyageDocId: string;
    try {
      [userDocId, voyageDocId] = await Promise.all([
        resolveDocumentId("authorized-users", authorizedUserId),
        resolveDocumentId("voyages", voyageId),
      ]);
    } catch (error) {
      if (error instanceof StrapiEntryNotFoundError) {
        return {
          ok: false,
          error: "Failed to enroll in voyage",
          data: null,
        };
      }
      throw error;
    }

    const response = await fetch(`${STRAPI_API_URL}/api/voyage-enrollments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          authorizedUser: userDocId,
          voyage: voyageDocId,
          enrolledAt: new Date().toISOString(),
        },
      }),
    });

    const responseData = await response.json();

    if (!response.ok || (response.ok && responseData.error)) {
      return {
        ok: false,
        error: responseData.error?.message || "Failed to enroll in voyage",
        data: null,
      };
    }

    const created = flattenAttributes(responseData.data);
    // Steps the member finished before joining count right away (ODY-675).
    if (created?.id) {
      await recordFinishedVoyageNodes(
        authorizedUserId,
        userDocId,
        voyageId,
        created,
      );
    }

    // Per-user only (see enrollInVoyage). Group enrollment calls this once
    // per member x voyage, so global sweeps here multiplied quickly.
    revalidateTag(CACHE_TAGS.voyageEnrollments(authorizedUserId));

    return { ok: true, error: null, data: created };
  } catch (err) {
    console.error("Error in enrollInVoyageDirect:", err);
    return {
      ok: false,
      error: "Database Error: Failed to enroll in voyage.",
      data: null,
    };
  }
}

/**
 * Fetches all voyage node completions for a specific user and voyage.
 */
export async function getVoyageNodeCompletions(
  authorizedUserId: number,
  voyageId: number,
): Promise<VoyageNodeCompletion[]> {
  return await fetchAPI<VoyageNodeCompletion[]>("/voyage-node-completions", {
    urlParams: {
      filters: {
        $and: [
          { authorizedUser: { id: { $eq: authorizedUserId } } },
          { voyageEnrollment: { voyage: { id: { $eq: voyageId } } } },
        ],
      },
      populate: {
        voyageNode: {
          fields: ["id"],
        },
      },
      pagination: { pageSize: 250, page: 1 },
    },
    next: {
      tags: [CACHE_TAGS.voyageEnrollments(authorizedUserId)],
      revalidate: 900,
    },
  });
}

/** The user's completion percentage in a voyage, from the nodes recorded so far */
async function countCompletionPercentage(
  allNodes: VoyageNode[],
  voyageId: number,
  userId: number,
): Promise<number> {
  const completions =
    (await fetchAPI<VoyageNodeCompletion[]>("/voyage-node-completions", {
      urlParams: {
        filters: {
          $and: [
            { authorizedUser: { id: { $eq: userId } } },
            { voyageEnrollment: { voyage: { id: { $eq: voyageId } } } },
          ],
        },
        populate: { voyageNode: { fields: ["id"] } },
        pagination: { pageSize: 250, page: 1 },
      },
      next: { revalidate: 0 },
    })) ?? [];

  const completedNodeIds = new Set(
    completions
      .map((c) => c.voyageNode?.id)
      .filter((id): id is number => id !== undefined),
  );
  const { computeCompletionPercentage } = await import("@/lib/voyage-progress");
  return Math.round(computeCompletionPercentage(allNodes, completedNodeIds));
}

/** The most PUTs one recount makes while completions keep arriving */
const MAX_PERCENTAGE_SAVES = 3;

/**
 * Recounts the user's completed nodes in a voyage and PUTs the new
 * completionPercentage on their voyage enrollment. Two completions recorded
 * at once can each count before the other saves, and the slower PUT would
 * then leave the older count. So after each PUT it counts again and saves
 * the newer value: the last save has counted every completion recorded
 * before it. Does no auth: callers have already checked that `enrollment`
 * is the user's.
 */
export async function putCompletionPercentage(
  allNodes: VoyageNode[],
  voyageId: number,
  userId: number,
  enrollment: EntryRef,
): Promise<Response> {
  let percentage = await countCompletionPercentage(allNodes, voyageId, userId);
  const url = await strapiEntryUrl("voyage-enrollments", enrollment);

  for (let save = 1; ; save++) {
    const response = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({ data: { completionPercentage: percentage } }),
    });
    if (!response.ok || save === MAX_PERCENTAGE_SAVES) return response;

    const latest = await countCompletionPercentage(allNodes, voyageId, userId);
    if (latest === percentage) return response;
    percentage = latest;
  }
}

/** The droplets a node needs finished: its droplet, or its playlist's droplets. */
export function nodeDropletIds(node: VoyageNode): number[] {
  if (node.nodeType === "droplet") {
    return node.droplet?.id ? [node.droplet.id] : [];
  }
  return (node.playlist?.droplets ?? []).map((d) => d.id);
}

/**
 * Records a completion for every node of the voyage the user has already
 * finished (ODY-675): a droplet node whose droplet is complete, or a playlist
 * node whose droplets are all complete. Lesson views only record a node at the
 * moment a droplet first completes, so this runs when the user joins a voyage.
 * Nodes already recorded on this enrollment are skipped, so it is safe to
 * repeat.
 *
 * Not exported and does no auth: callers pass a user and the voyage enrollment
 * they just created for that user. Errors are logged and swallowed so joining
 * still succeeds.
 */
export async function recordFinishedVoyageNodes(
  userId: number,
  userDocId: string,
  voyageId: number,
  enrollment: { id: number; documentId?: string },
): Promise<void> {
  try {
    const nodes = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
      urlParams: {
        filters: { voyage: { id: { $eq: voyageId } } },
        fields: ["id", "branchType", "nodeType"],
        populate: {
          droplet: { fields: ["id", "status"] },
          playlist: {
            fields: ["id"],
            populate: { droplets: { fields: ["id"] } },
          },
        },
        pagination: { pageSize: 250, page: 1 },
      },
      next: { revalidate: 0 },
    });
    if (!nodes?.length) return;

    const dropletIds = [...new Set(nodes.flatMap(nodeDropletIds))];
    if (dropletIds.length === 0) return;

    const completedEnrollments =
      (await fetchAPI<Enrollment[]>("/enrollments", {
        urlParams: {
          filters: {
            $and: [
              { authorizedUser: { id: { $eq: userId } } },
              { droplet: { id: { $in: dropletIds } } },
              { isComplete: { $eq: true } },
            ],
          },
          fields: ["id"],
          populate: { droplet: { fields: ["id"] } },
          pagination: { pageSize: 250, page: 1 },
        },
        next: { revalidate: 0 },
      })) ?? [];
    const finished = new Set(completedEnrollments.map((e) => e.droplet?.id));

    const recorded =
      (await fetchAPI<VoyageNodeCompletion[]>("/voyage-node-completions", {
        urlParams: {
          filters: {
            $and: [
              { authorizedUser: { id: { $eq: userId } } },
              { voyageEnrollment: { id: { $eq: enrollment.id } } },
            ],
          },
          populate: { voyageNode: { fields: ["id"] } },
          pagination: { pageSize: 250, page: 1 },
        },
        next: { revalidate: 0 },
      })) ?? [];
    const recordedNodeIds = new Set(recorded.map((c) => c.voyageNode?.id));

    const toRecord = nodes.filter((node) => {
      const ids = nodeDropletIds(node);
      return (
        !recordedNodeIds.has(node.id) &&
        ids.length > 0 &&
        ids.every((id) => finished.has(id))
      );
    });
    if (toRecord.length === 0) return;

    const voyageEnrollment = await resolveDocumentId(
      "voyage-enrollments",
      enrollment,
    );
    const completedAt = new Date().toISOString();
    for (const node of toRecord) {
      const response = await fetch(
        `${STRAPI_API_URL}/api/voyage-node-completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          body: JSON.stringify({
            data: {
              voyageNode: await resolveDocumentId("voyage-nodes", node),
              voyageEnrollment,
              authorizedUser: userDocId,
              completedAt,
            },
          }),
        },
      );
      if (!response.ok) {
        console.error(
          `Failed to record voyage node ${node.id} as complete:`,
          response.status,
        );
      }
    }

    const putResponse = await putCompletionPercentage(
      nodes,
      voyageId,
      userId,
      enrollment,
    );
    if (!putResponse.ok) {
      console.error(
        "Failed to update voyage enrollment percentage:",
        putResponse.status,
      );
    }
  } catch (err) {
    console.error("Error in recordFinishedVoyageNodes:", err);
  }
}

/**
 * Called when a droplet is fully completed.
 * Checks if this droplet belongs to a playlist that is part of a voyage node,
 * and also checks if this droplet is directly linked to a voyage node.
 * If so, marks those nodes as complete (if not already done).
 * Errors are swallowed so they don't break the caller.
 */
export async function checkAndCompleteVoyageNode(
  dropletId: number,
  userId: number,
): Promise<void> {
  try {
    // 0. Find playlists that contain this droplet
    const playlists = await fetchAPI<{ id: number }[]>("/playlists", {
      urlParams: {
        filters: { droplets: { id: { $eq: dropletId } } },
        fields: ["id"],
        pagination: { pageSize: 50, page: 1 },
      },
      next: { tags: [CACHE_TAGS.voyages], revalidate: 900 },
    });

    // Check each playlist for voyage node connections
    for (const playlist of playlists) {
      await checkPlaylistVoyageNode(playlist.id, userId);
    }
  } catch {
    // Errors must never surface to the caller
  }

  // Also check if this droplet is directly linked to a voyage node
  await checkDropletVoyageNode(dropletId, userId);
}

export async function checkDropletVoyageNode(
  dropletId: number,
  userId: number,
): Promise<void> {
  try {
    const voyageNodes = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
      urlParams: {
        filters: {
          $and: [
            { nodeType: { $eq: "droplet" } },
            { droplet: { id: { $eq: dropletId } } },
          ],
        },
        fields: ["id"],
        populate: { voyage: { fields: ["id"] } },
        pagination: { pageSize: 50, page: 1 },
      },
      next: {
        tags: [CACHE_TAGS.voyageEnrollments(userId)],
        revalidate: 900,
      },
    });

    if (voyageNodes.length === 0) return;

    for (const node of voyageNodes) {
      const voyageId = node.voyage?.id;
      if (!voyageId) continue;

      const enrollments = await fetchAPI<VoyageEnrollment[]>(
        "/voyage-enrollments",
        {
          urlParams: {
            filters: {
              $and: [
                { authorizedUser: { id: { $eq: userId } } },
                { voyage: { id: { $eq: voyageId } } },
              ],
            },
            fields: ["id"],
            pagination: { pageSize: 1, page: 1 },
          },
          next: {
            tags: [CACHE_TAGS.voyageEnrollments(userId)],
            revalidate: 900,
          },
        },
      );

      const enrollment = enrollments[0];
      if (!enrollment) continue;

      const existingCompletions = await fetchAPI<VoyageNodeCompletion[]>(
        "/voyage-node-completions",
        {
          urlParams: {
            filters: {
              $and: [
                { authorizedUser: { id: { $eq: userId } } },
                { voyageNode: { id: { $eq: node.id } } },
              ],
            },
            fields: ["id"],
            pagination: { pageSize: 1, page: 1 },
          },
          next: {
            tags: [CACHE_TAGS.voyageEnrollments(userId)],
            revalidate: 900,
          },
        },
      );

      if (existingCompletions.length > 0) continue;

      await recordVoyageNodeCompletion(node.id, enrollment.id, { id: userId });
    }
  } catch (err) {
    console.error("Error in checkDropletVoyageNode:", err);
  }
}

export async function checkPlaylistVoyageNode(
  playlistId: number,
  userId: number,
): Promise<void> {
  try {
    // 1. Find voyage nodes that reference this playlist
    const voyageNodes = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
      urlParams: {
        filters: { playlist: { id: { $eq: playlistId } } },
        fields: ["id"],
        populate: { voyage: { fields: ["id"] } },
        pagination: { pageSize: 50, page: 1 },
      },
      next: {
        tags: [CACHE_TAGS.voyageEnrollments(userId)],
        revalidate: 900,
      },
    });

    if (voyageNodes.length === 0) return;

    // 2. Verify ALL droplets in this playlist are complete for the user
    const playlistDroplets = await fetchAPI<
      { id: number; droplets?: { id: number }[] }[]
    >("/playlists", {
      urlParams: {
        filters: { id: { $eq: playlistId } },
        fields: ["id"],
        populate: { droplets: { fields: ["id"] } },
        pagination: { pageSize: 1, page: 1 },
      },
      next: { tags: [CACHE_TAGS.voyages], revalidate: 900 },
    });

    const dropletIds: number[] =
      playlistDroplets[0]?.droplets?.map((d) => d.id) ?? [];

    if (dropletIds.length === 0) return;

    // Every droplet needs a completed enrollment. Count distinct droplets
    // across all pages, not rows: a droplet with two enrollment rows must not
    // stand in for another droplet that isn't finished.
    const completedEnrollments = await fetchAllPages<Enrollment>(
      "/enrollments",
      {
        urlParams: {
          filters: {
            $and: [
              { authorizedUser: { id: { $eq: userId } } },
              { droplet: { id: { $in: dropletIds } } },
              { isComplete: { $eq: true } },
            ],
          },
          fields: ["id"],
          populate: { droplet: { fields: ["id"] } },
        },
        next: { revalidate: 0 },
      },
    );
    const finished = new Set(completedEnrollments.map((e) => e.droplet?.id));

    if (!dropletIds.every((id) => finished.has(id))) return;

    for (const node of voyageNodes) {
      const voyageId = node.voyage?.id;
      if (!voyageId) continue;

      // 3. Check if user has a voyage enrollment for this voyage
      const enrollments = await fetchAPI<VoyageEnrollment[]>(
        "/voyage-enrollments",
        {
          urlParams: {
            filters: {
              $and: [
                { authorizedUser: { id: { $eq: userId } } },
                { voyage: { id: { $eq: voyageId } } },
              ],
            },
            fields: ["id"],
            pagination: { pageSize: 1, page: 1 },
          },
          next: {
            tags: [CACHE_TAGS.voyageEnrollments(userId)],
            revalidate: 900,
          },
        },
      );

      const enrollment = enrollments[0];
      if (!enrollment) continue;

      // 4. Check if this node is already completed
      const existingCompletions = await fetchAPI<VoyageNodeCompletion[]>(
        "/voyage-node-completions",
        {
          urlParams: {
            filters: {
              $and: [
                { authorizedUser: { id: { $eq: userId } } },
                { voyageNode: { id: { $eq: node.id } } },
              ],
            },
            fields: ["id"],
            pagination: { pageSize: 1, page: 1 },
          },
          next: {
            tags: [CACHE_TAGS.voyageEnrollments(userId)],
            revalidate: 900,
          },
        },
      );

      if (existingCompletions.length > 0) continue;

      // 5. Mark the node as complete
      await recordVoyageNodeCompletion(node.id, enrollment.id, { id: userId });
    }
  } catch (err) {
    console.error("Error in checkPlaylistVoyageNode:", err);
    // Swallow error so playlist completion is not broken
  }
}

/**
 * Records one voyage node as complete for `authorizedUser`, then updates the
 * enrollment's completionPercentage. Does no auth: the caller passes the
 * user (the session user, or the user a server flow just finished a droplet
 * for). It still checks that the enrollment belongs to that user and the node
 * to the same voyage. Returns the same `{ ok, error, data }` as the action.
 */
export async function recordVoyageNodeCompletion(
  voyageNodeId: number,
  voyageEnrollmentId: number,
  authorizedUser: { id: number; documentId?: string },
) {
  const userId = authorizedUser.id;
  // Verify the enrollment belongs to the calling user and the node belongs to the same voyage
  const enrollmentCheck = await fetchAPI<VoyageEnrollment[]>(
    "/voyage-enrollments",
    {
      urlParams: {
        filters: {
          $and: [
            { id: { $eq: voyageEnrollmentId } },
            { authorizedUser: { id: { $eq: userId } } },
            { voyage: { voyage_nodes: { id: { $eq: voyageNodeId } } } },
          ],
        },
        fields: ["id"],
        pagination: { pageSize: 1, page: 1 },
      },
      next: { revalidate: 0 },
    },
  );

  if (enrollmentCheck.length === 0) {
    return {
      ok: false,
      error: "Enrollment not found or unauthorized",
      data: null,
    };
  }

  // Check for existing completion (idempotent — prevent duplicates from race conditions)
  const existing = await fetchAPI<VoyageNodeCompletion[]>(
    "/voyage-node-completions",
    {
      urlParams: {
        filters: {
          $and: [
            { authorizedUser: { id: { $eq: userId } } },
            { voyageNode: { id: { $eq: voyageNodeId } } },
          ],
        },
        fields: ["id"],
        pagination: { pageSize: 1, page: 1 },
      },
      next: { revalidate: 0 },
    },
  );

  // The enrollment check above returned the enrollment entity, so its
  // documentId is used without a lookup.
  const enrollmentRef = {
    id: voyageEnrollmentId,
    documentId: enrollmentCheck[0].documentId,
  };

  if (existing.length > 0) {
    // Already recorded. This may be a retry after the percentage failed to
    // save, so recount it instead of keeping the old percentage.
    const saved = await savePercentageAfterCompletion(
      voyageEnrollmentId,
      enrollmentRef,
      userId,
    );
    revalidateTag(CACHE_TAGS.voyageEnrollments(userId));
    return saved
      ? { ok: true, error: null, data: existing[0] }
      : { ok: false, error: PERCENTAGE_NOT_SAVED, data: existing[0] };
  }

  // Create the voyage-node-completion record. Relation values are
  // documentIds on Strapi v5.
  let completionRelations: {
    voyageNode: string;
    voyageEnrollment: string;
    authorizedUser: string;
  };
  try {
    const [voyageNode, voyageEnrollment, authorizedUserDoc] = await Promise.all(
      [
        resolveDocumentId("voyage-nodes", voyageNodeId),
        resolveDocumentId("voyage-enrollments", enrollmentRef),
        resolveDocumentId("authorized-users", {
          id: userId,
          documentId: authorizedUser.documentId,
        }),
      ],
    );
    completionRelations = {
      voyageNode,
      voyageEnrollment,
      authorizedUser: authorizedUserDoc,
    };
  } catch (error) {
    if (error instanceof StrapiEntryNotFoundError) {
      return {
        ok: false,
        error: "Failed to mark node as complete",
        data: null,
      };
    }
    throw error;
  }

  const completionResponse = await fetch(
    `${STRAPI_API_URL}/api/voyage-node-completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          ...completionRelations,
          completedAt: new Date().toISOString(),
        },
      }),
    },
  );

  const completionData = await completionResponse.json();

  if (!completionResponse.ok || completionData.error) {
    return {
      ok: false,
      error: completionData.error?.message || "Failed to mark node as complete",
      data: null,
    };
  }

  const saved = await savePercentageAfterCompletion(
    voyageEnrollmentId,
    enrollmentRef,
    userId,
  );

  // Per-user only: completions and completionPercentage belong to this
  // user, and every read that returns them carries this user's tag.
  revalidateTag(CACHE_TAGS.voyageEnrollments(userId));

  return saved
    ? { ok: true, error: null, data: flattenAttributes(completionData.data) }
    : {
        ok: false,
        error: PERCENTAGE_NOT_SAVED,
        data: flattenAttributes(completionData.data),
      };
}

const PERCENTAGE_NOT_SAVED =
  "Node marked complete but failed to update progress percentage.";

/**
 * Recounts a voyage enrollment's completionPercentage after a node is
 * recorded. False only when saving it failed; an enrollment with no voyage
 * has nothing to count. Does no auth: the caller checked the enrollment.
 */
async function savePercentageAfterCompletion(
  voyageEnrollmentId: number,
  enrollmentRef: EntryRef,
  userId: number,
): Promise<boolean> {
  // 1. Fetch the enrollment to get the voyage id
  const enrollments = await fetchAPI<VoyageEnrollment[]>(
    "/voyage-enrollments",
    {
      urlParams: {
        filters: { id: { $eq: voyageEnrollmentId } },
        fields: ["id", "completionPercentage"],
        populate: { voyage: { fields: ["id"] } },
        pagination: { pageSize: 1, page: 1 },
      },
      next: {
        tags: [CACHE_TAGS.voyageEnrollments(userId)],
        revalidate: 900,
      },
    },
  );
  const voyageId = enrollments?.[0]?.voyage?.id;
  if (!voyageId) return true;

  // 2. Fetch all voyage nodes for this voyage
  const allNodes = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
    urlParams: {
      filters: { voyage: { id: { $eq: voyageId } } },
      fields: ["id", "branchType", "nodeType"],
      populate: { droplet: { fields: ["id", "status"] } },
      pagination: { pageSize: 250, page: 1 },
    },
    next: {
      tags: [CACHE_TAGS.voyageEnrollments(userId)],
      revalidate: 900,
    },
  });

  // 3. Recount completions (incl. the new one) and save the percentage
  const putResponse = await putCompletionPercentage(
    allNodes,
    voyageId,
    userId,
    enrollmentRef,
  );
  if (putResponse.ok) return true;
  console.error(
    "Failed to update voyage enrollment percentage:",
    await putResponse.text().catch(() => "unknown"),
  );
  return false;
}
