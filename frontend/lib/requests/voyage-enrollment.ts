"use server";

import {
  Droplet,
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
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import { getCurrentUser } from "@/lib/auth/session";
import { getCachedUser } from "./cached";
import { requireRole } from "@/lib/auth/require-role";
import { withAuth, assertOwner } from "@/lib/auth/guards";
import {
  resolveDocumentId,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
  type EntryRef,
  type StrapiCollection,
} from "@/lib/strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";

const STRAPI_API_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL || "http://localhost:1337";
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

// Not exported: "use server" files may only export functions (see guard test).
const CLAIM_BYPASS_ROLES = [
  AuthorizedUserRoleTitle.SysAdmin,
  AuthorizedUserRoleTitle.Faculty,
] as const;

/**
 * Like strapiEntryUrl, but returns null when the entry no longer exists so the
 * caller can return the same result a Strapi 404 used to produce.
 */
async function entryUrlOrNull(
  collection: StrapiCollection,
  ref: EntryRef,
): Promise<string | null> {
  try {
    return await strapiEntryUrl(collection, ref);
  } catch (error) {
    if (error instanceof StrapiEntryNotFoundError) return null;
    throw error;
  }
}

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
 * Enrolls the current user in a voyage.
 * Idempotent: if already enrolled, returns the existing enrollment.
 * Draft voyages are only accessible to SysAdmin and Faculty.
 */
export async function enrollInVoyage(voyageId: number) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) {
      return { ok: false, error: gate.error, data: null };
    }

    const authorizedUser = await getCachedUser(gate.user.email);
    if (!authorizedUser?.id) {
      return { ok: false, error: "Authorized user not found", data: null };
    }

    // Draft guard: fetch voyage status before enrolling
    const voyage = await fetchAPI<{
      id: number;
      documentId?: string;
      status: string;
    } | null>(`/voyages/${await resolveDocumentId("voyages", voyageId)}`, {
      urlParams: { fields: ["id", "status"] },
      cache: "no-store",
    });

    if (!voyage) {
      return { ok: false, error: "not_found", data: null };
    }

    const isStaff =
      gate.user.roles.includes(AuthorizedUserRoleTitle.SysAdmin) ||
      gate.user.roles.includes(AuthorizedUserRoleTitle.Faculty);

    if (voyage.status !== "published" && !isStaff) {
      return { ok: false, error: "forbidden", data: null };
    }

    const existing = await getVoyageEnrollment(authorizedUser.id, voyageId);
    if (existing) {
      return { ok: true, error: null, data: existing };
    }

    // Relation values are documentIds on Strapi v5
    const [userDocId, voyageDocId] = await Promise.all([
      resolveDocumentId("authorized-users", authorizedUser),
      resolveDocumentId("voyages", {
        id: voyageId,
        documentId: voyage.documentId,
      }),
    ]);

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
    // Steps finished before joining count right away (ODY-675).
    if (created?.id) {
      await recordFinishedVoyageNodes(
        authorizedUser.id,
        userDocId,
        voyageId,
        created,
      );
    }

    // Per-user only. Every cached voyage-enrollment read also carries the
    // per-user tag of each user it returns (incl. the group progress grid),
    // and voyage reads (`voyages`) contain no enrollment data or counts.
    revalidateTag(CACHE_TAGS.voyageEnrollments(authorizedUser.id));

    return { ok: true, error: null, data: created };
  } catch (err) {
    console.error("Error in enrollInVoyage:", err);
    return {
      ok: false,
      error: "Database Error: Failed to enroll in voyage.",
      data: null,
    };
  }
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
    const existing = await getVoyageEnrollment(authorizedUserId, voyageId);
    if (existing) {
      return { ok: true, error: null, data: existing };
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
 * Unenrolls the current user from a voyage.
 * No-op if the user is not enrolled.
 */
export async function unenrollFromVoyage(voyageId: number) {
  try {
    const user = await getCurrentUser();
    if (!user?.email) {
      return { ok: false, error: "User not authenticated", data: null };
    }

    const authorizedUser = await getCachedUser(user.email);
    if (!authorizedUser?.id) {
      return { ok: false, error: "Authorized user not found", data: null };
    }

    const enrollment = await getVoyageEnrollment(authorizedUser.id, voyageId);
    if (!enrollment) {
      return { ok: true, error: null, data: null };
    }

    // Delete associated voyage-node-completion records first (no cascade in Strapi v4)
    const completions = await fetchAPI<VoyageNodeCompletion[]>(
      "/voyage-node-completions",
      {
        urlParams: {
          filters: {
            $and: [
              { authorizedUser: { id: { $eq: authorizedUser.id } } },
              { voyageEnrollment: { id: { $eq: enrollment.id } } },
            ],
          },
          fields: ["id"],
          pagination: { pageSize: 250, page: 1 },
        },
        next: { revalidate: 0 },
      },
    );

    await Promise.all(
      completions.map(async (completion) => {
        // A completion that no longer exists is already gone (the 404 was
        // ignored before too).
        const completionUrl = await entryUrlOrNull(
          "voyage-node-completions",
          completion,
        );
        if (!completionUrl) return;
        return fetch(completionUrl, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
        });
      }),
    );

    const enrollmentUrl = await entryUrlOrNull(
      "voyage-enrollments",
      enrollment,
    );
    const response = enrollmentUrl
      ? await fetch(enrollmentUrl, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
        })
      : null;

    if (!response?.ok) {
      return {
        ok: false,
        error: "Failed to unenroll from voyage.",
        data: null,
      };
    }

    const body = await readJsonOrNull(response);

    // Per-user only (see enrollInVoyage). Node completions are read with the
    // per-user tag too (getVoyageNodeCompletions).
    revalidateTag(CACHE_TAGS.voyageEnrollments(authorizedUser.id));

    return {
      ok: true,
      error: null,
      data: flattenAttributes(body?.data ?? null),
    };
  } catch (err) {
    console.error("Error in unenrollFromVoyage:", err);
    return {
      ok: false,
      error: "Database Error: Failed to unenroll from voyage.",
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

/**
 * Recounts the user's completed nodes in a voyage and PUTs the new
 * completionPercentage on their voyage enrollment. Not exported and does no
 * auth: callers have already checked that `enrollment` is the user's.
 */
async function putCompletionPercentage(
  allNodes: VoyageNode[],
  voyageId: number,
  userId: number,
  enrollment: EntryRef,
): Promise<Response> {
  const completions = await fetchAPI<VoyageNodeCompletion[]>(
    "/voyage-node-completions",
    {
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
    },
  );

  const completedNodeIds = new Set(
    completions
      .map((c) => c.voyageNode?.id)
      .filter((id): id is number => id !== undefined),
  );
  const { computeCompletionPercentage } = await import("@/lib/voyage-progress");
  const newPercentage = Math.round(
    computeCompletionPercentage(allNodes, completedNodeIds),
  );

  return fetch(await strapiEntryUrl("voyage-enrollments", enrollment), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
      ...STRAPI_RESPONSE_FORMAT_HEADER,
    },
    body: JSON.stringify({ data: { completionPercentage: newPercentage } }),
  });
}

/** The droplets a node needs finished: its droplet, or its playlist's droplets. */
function nodeDropletIds(node: VoyageNode): number[] {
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
async function recordFinishedVoyageNodes(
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
 * Marks a voyage node as complete for the current user.
 * Creates a voyage-node-completion record, then recalculates and updates
 * the completionPercentage on the voyage-enrollment.
 */
export async function markVoyageNodeComplete(
  voyageNodeId: number,
  voyageEnrollmentId: number,
  authorizedUserId?: number,
) {
  try {
    const user = await getCurrentUser();
    if (!user?.email) {
      return { ok: false, error: "User not authenticated", data: null };
    }

    const authorizedUser = await getCachedUser(user.email);
    if (!authorizedUser?.id) {
      return { ok: false, error: "Authorized user not found", data: null };
    }

    const userId = authorizedUserId ?? authorizedUser.id;
    if (userId !== authorizedUser.id) {
      return { ok: false, error: "Unauthorized", data: null };
    }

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

    if (existing.length > 0) {
      return { ok: true, error: null, data: existing[0] };
    }

    // The enrollment check above returned the enrollment entity, so its
    // documentId is used without a lookup.
    const enrollmentRef = {
      id: voyageEnrollmentId,
      documentId: enrollmentCheck[0].documentId,
    };

    // Create the voyage-node-completion record. Relation values are
    // documentIds on Strapi v5.
    let completionRelations: {
      voyageNode: string;
      voyageEnrollment: string;
      authorizedUser: string;
    };
    try {
      const [voyageNode, voyageEnrollment, authorizedUserDoc] =
        await Promise.all([
          resolveDocumentId("voyage-nodes", voyageNodeId),
          resolveDocumentId("voyage-enrollments", enrollmentRef),
          resolveDocumentId("authorized-users", {
            id: userId,
            documentId: authorizedUser.documentId,
          }),
        ]);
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
        error:
          completionData.error?.message || "Failed to mark node as complete",
        data: null,
      };
    }

    // Recalculate completionPercentage:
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
          tags: [CACHE_TAGS.voyageEnrollments(authorizedUser.id)],
          revalidate: 900,
        },
      },
    );

    const enrollment = enrollments[0];
    if (enrollment?.voyage?.id) {
      const voyageId = enrollment.voyage.id;

      // 2. Fetch all voyage nodes for this voyage
      const allNodes = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
        urlParams: {
          filters: { voyage: { id: { $eq: voyageId } } },
          fields: ["id", "branchType", "nodeType"],
          populate: { droplet: { fields: ["id", "status"] } },
          pagination: { pageSize: 250, page: 1 },
        },
        next: {
          tags: [CACHE_TAGS.voyageEnrollments(authorizedUser.id)],
          revalidate: 900,
        },
      });

      // 3-5. Recount completions (incl. the new one) and save the percentage
      const putResponse = await putCompletionPercentage(
        allNodes,
        voyageId,
        authorizedUser.id,
        enrollmentRef,
      );

      if (!putResponse.ok) {
        console.error(
          "Failed to update voyage enrollment percentage:",
          await putResponse.text().catch(() => "unknown"),
        );
        revalidateTag(CACHE_TAGS.voyageEnrollments(authorizedUser.id));
        return {
          ok: false,
          error:
            "Node marked complete but failed to update progress percentage.",
          data: flattenAttributes(completionData.data),
        };
      }
    }

    // Per-user only: completions and completionPercentage belong to this
    // user, and every read that returns them carries this user's tag.
    revalidateTag(CACHE_TAGS.voyageEnrollments(authorizedUser.id));

    return {
      ok: true,
      error: null,
      data: flattenAttributes(completionData.data),
    };
  } catch (err) {
    console.error("Error in markVoyageNodeComplete:", err);
    return {
      ok: false,
      error: "Database Error: Failed to mark voyage node as complete.",
      data: null,
    };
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

      await markVoyageNodeComplete(node.id, enrollment.id, userId);
    }
  } catch (err) {
    console.error("Error in checkDropletVoyageNode:", err);
  }
}

async function checkPlaylistVoyageNode(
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

    // Check user has isComplete enrollment for every droplet
    const completedEnrollments = await fetchAPI<{ id: number }[]>(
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
          pagination: { pageSize: dropletIds.length, page: 1 },
        },
        next: { revalidate: 0 },
      },
    );

    if (completedEnrollments.length < dropletIds.length) return;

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
      await markVoyageNodeComplete(node.id, enrollment.id, userId);
    }
  } catch (err) {
    console.error("Error in checkPlaylistVoyageNode:", err);
    // Swallow error so playlist completion is not broken
  }
}

export async function claimNodeForUser(
  voyageNodeId: number,
  userId: number,
): Promise<{
  ok: boolean;
  error: string | null;
  data: { dropletSlug: string } | null;
}> {
  return withAuth([], async (user) => {
    // userId is the target of the claim, not the caller.
    const self = assertOwner(userId, user, {
      bypassRoles: CLAIM_BYPASS_ROLES,
    });
    if (!self.ok) return { ok: false, error: self.error, data: null };

    const nodes = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
      urlParams: {
        filters: { id: { $eq: voyageNodeId } },
        fields: ["id", "label", "nodeType", "claimStatus"],
        populate: { voyage: { fields: ["name"] } },
        pagination: { pageSize: 1, page: 1 },
      },
      next: { tags: [CACHE_TAGS.voyages], revalidate: 0 },
    });

    const node = nodes[0];
    if (!node) return { ok: false, error: "Voyage node not found", data: null };
    if (node.nodeType !== "droplet")
      return { ok: false, error: "Node is not a droplet node", data: null };
    if (node.claimStatus !== "unclaimed")
      return { ok: false, error: "Node is not unclaimed", data: null };

    const voyageName = node.voyage?.name ?? "Voyage";
    const baseName = `${node.label} — ${voyageName}`;

    let dropletData: Droplet | null = null;
    let finalName = baseName;

    // Relation values are documentIds on Strapi v5
    let claimerDocId: string;
    try {
      claimerDocId = await resolveDocumentId("authorized-users", userId);
    } catch (error) {
      if (error instanceof StrapiEntryNotFoundError) {
        // Strapi used to reject the unknown relation with a 400 on every retry
        return {
          ok: false,
          error: "Failed to create droplet after retries",
          data: null,
        };
      }
      throw error;
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      finalName = attempt === 0 ? baseName : `${baseName} (${attempt})`;
      const slug = finalName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const createRes = await fetch(`${STRAPI_API_URL}/api/droplets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            name: finalName,
            slug,
            type: "knowledge",
            focusArea: "technical",
            difficulty: "beginner",
            status: "draft",
            isHidden: true,
            learningObjectives: [{ objective: "TBD" }],
            authorized_users: { connect: [claimerDocId] },
          },
        }),
      });

      if (createRes.ok) {
        const raw = await createRes.json();
        dropletData = flattenAttributes(raw.data);
        break;
      }
      if (createRes.status !== 400) {
        return { ok: false, error: "Failed to create droplet", data: null };
      }
    }

    if (!dropletData)
      return {
        ok: false,
        error: "Failed to create droplet after retries",
        data: null,
      };

    await fetch(await strapiEntryUrl("voyage-nodes", node), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          droplet: await resolveDocumentId("droplets", dropletData),
          claimedBy: claimerDocId,
          claimStatus: "claimed",
        },
      }),
    });

    revalidateTag(CACHE_TAGS.voyages);
    revalidateTag(CACHE_TAGS.droplets);

    return { ok: true, error: null, data: { dropletSlug: dropletData.slug } };
  });
}

export async function claimVoyageDropletNode(voyageNodeId: number) {
  return withAuth(
    [
      AuthorizedUserRoleTitle.ContentCreator,
      AuthorizedUserRoleTitle.ContentEditor,
      AuthorizedUserRoleTitle.Faculty,
      AuthorizedUserRoleTitle.SysAdmin,
    ],
    (user) => claimNodeForUser(voyageNodeId, user.id),
  );
}

export async function unclaimVoyageDropletNode(voyageNodeId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error };

  const nodeData = await fetchAPI<VoyageNode[]>("/voyage-nodes", {
    urlParams: {
      filters: { id: { $eq: voyageNodeId } },
      fields: ["id", "claimStatus"],
      populate: { claimedBy: { fields: ["id"] } },
      pagination: { pageSize: 1, page: 1 },
    },
    next: { tags: [CACHE_TAGS.voyages], revalidate: 0 },
  });

  const node = nodeData[0];
  if (!node) return { ok: false, error: "Node not found" };
  if (node.claimStatus !== "claimed")
    return { ok: false, error: "Node is not claimed" };

  const owner = assertOwner(node.claimedBy?.id, gate.user, {
    bypassRoles: CLAIM_BYPASS_ROLES,
  });
  if (!owner.ok) return { ok: false, error: owner.error };

  await fetch(await strapiEntryUrl("voyage-nodes", node), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
      ...STRAPI_RESPONSE_FORMAT_HEADER,
    },
    body: JSON.stringify({
      data: { droplet: null, claimedBy: null, claimStatus: "unclaimed" },
    }),
  });

  revalidateTag(CACHE_TAGS.voyages);
  revalidateTag(CACHE_TAGS.droplets);

  return { ok: true, error: null };
}
