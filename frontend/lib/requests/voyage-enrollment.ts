"use server";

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
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import {
  getVoyageEnrollment,
  recordFinishedVoyageNodes,
  recordVoyageNodeCompletion,
} from "./voyage-enrollment-server";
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

// Not exported: "use server" files may only export functions.
const CLAIM_ROLES = [
  AuthorizedUserRoleTitle.ContentCreator,
  AuthorizedUserRoleTitle.ContentEditor,
  AuthorizedUserRoleTitle.Faculty,
  AuthorizedUserRoleTitle.SysAdmin,
];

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
 * Unenrolls the current user from a voyage.
 * No-op if the user is not enrolled.
 */
export async function unenrollFromVoyage(voyageId: number) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) {
      return { ok: false, error: gate.error, data: null };
    }

    const authorizedUser = await getCachedUser(gate.user.email);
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
 * Marks a voyage node as complete for the current user.
 * Creates a voyage-node-completion record, then recalculates and updates
 * the completionPercentage on the voyage-enrollment.
 */
export async function markVoyageNodeComplete(
  voyageNodeId: number,
  voyageEnrollmentId: number,
) {
  try {
    // The caller is always the session user; no user id comes from the client.
    const gate = await requireRole([]);
    if (!gate.ok) {
      return { ok: false, error: gate.error, data: null };
    }

    const authorizedUser = await getCachedUser(gate.user.email);
    if (!authorizedUser?.id) {
      return { ok: false, error: "Authorized user not found", data: null };
    }

    return await recordVoyageNodeCompletion(
      voyageNodeId,
      voyageEnrollmentId,
      authorizedUser,
    );
  } catch (err) {
    console.error("Error in markVoyageNodeComplete:", err);
    return {
      ok: false,
      error: "Database Error: Failed to mark voyage node as complete.",
      data: null,
    };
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
  // Same roles as claimVoyageDropletNode: claiming for yourself must not skip
  // the Content Creator check (ODY-507).
  return withAuth(CLAIM_ROLES, async (user) => {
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

    let dropletData: any = null;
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
  return withAuth(CLAIM_ROLES, (user) =>
    claimNodeForUser(voyageNodeId, user.id),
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
