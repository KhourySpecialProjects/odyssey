"use server";

import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { accessRequestSchema } from "./validations/access-request";
import { reportSchema } from "./validations/report";
import type { CreationRequest } from "@/types";
import { isTimeZone } from "./time-zones";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { Buffer } from "node:buffer";
import { writeFile, mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import {
  isLocal,
  LOCAL_UPLOADS_DIR,
  s3,
  storeImage,
  removeImage,
} from "@/lib/storage/image-store";
import { checkDropletContentWrite } from "@/lib/auth/review-freeze";
import { createAuthorizedUser } from "./requests/authorized-user";
import { claimNodeForUser } from "./requests/voyage-enrollment";
import { creationRequestSchema } from "./validations/creation-request";
import { MAX_DATASET_FILE_SIZE } from "./validations/dataset";
import qs from "qs";
import {
  fetchAPI,
  flattenAttributes,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "@/lib/utils";
import { CACHE_TAGS } from "./cache-tags";
import Anthropic from "@anthropic-ai/sdk";
import {
  checkRateLimit,
  formatRateLimitError,
} from "@/lib/import/rate-limiter";
import { requireRole } from "@/lib/auth/require-role";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "@/lib/strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";

const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/** Roles that author content: they may upload and delete images and files. */
const AUTHOR_ROLES = [
  AuthorizedUserRoleTitle.SysAdmin,
  AuthorizedUserRoleTitle.ContentCreator,
  AuthorizedUserRoleTitle.ContentEditor,
  AuthorizedUserRoleTitle.Faculty,
];

/** The caller's address from the proxy header (the ALB appends it last). */
async function callerAddress(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",").pop()?.trim() || "unknown";
}

/** Reads a positive integer droplet id from a form field, or null. */
function parseDropletId(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Uploads an image.
 *
 * Who may call (ODY-510):
 * - `purpose=avatar`: any signed-in user (profile photos in settings, and an
 *   admin editing a user's photo). Image files only.
 * - Otherwise (lesson and editor images): an authoring role. When the form
 *   carries a `dropletId`, the caller must also have write rights on that
 *   droplet (author, or System Admin / Content Editor, and not frozen).
 *   The editor blocks have no droplet in scope, so they send none.
 * Uploads get fresh random keys, so leaving `dropletId` out can't overwrite
 * anything. The sign-in photo sync uses `storeImage` directly (no session).
 */
export async function uploadImage(formData: FormData) {
  const isAvatar = formData.get("purpose") === "avatar";
  const gate = await requireRole(isAvatar ? [] : AUTHOR_ROLES);
  if (!gate.ok) return { ok: false, error: gate.error, url: null };

  const file = formData.get("image");
  if (!file || typeof file === "string" || file.size == 0) {
    return { ok: false, error: "no image", url: null };
  }
  if (isAvatar && !file.type.startsWith("image/")) {
    return { ok: false, error: "Please choose an image file.", url: null };
  }

  const rawDropletId = formData.get("dropletId");
  if (!isAvatar && rawDropletId !== null) {
    const dropletId = parseDropletId(rawDropletId);
    if (dropletId === null) {
      return { ok: false, error: "forbidden", url: null };
    }
    const check = await checkDropletContentWrite(gate.user, dropletId);
    if (!check.ok) return { ok: false, error: check.error, url: null };
  }

  return storeImage(file);
}

const ALLOWED_DATASET_EXTENSIONS = new Set(["csv", "json", "xlsx"]);

/**
 * Deletes a dataset file from storage (a removed dataset, or the clean-up
 * after a failed save). The caller needs write rights on `dropletId`
 * (ODY-510). If a dataset record already points at this file, it must belong
 * to that same droplet, so one author can't delete another droplet's file.
 */
export async function deleteDataset(fileUrl: string, dropletId: number) {
  const gate = await requireRole(AUTHOR_ROLES);
  if (!gate.ok) return { ok: false, error: gate.error };
  const check = await checkDropletContentWrite(gate.user, dropletId);
  if (!check.ok) return { ok: false, error: check.error };

  // Images, avatars and notebooks share the bucket root and no record ties
  // them to this droplet, so only dataset-type files may be removed here.
  const extension = fileUrl.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_DATASET_EXTENSIONS.has(extension)) {
    return { ok: false, error: "forbidden" };
  }

  try {
    const records = await fetchAPI<
      { id: number; droplet?: { id: number } | null }[]
    >("/datasets", {
      urlParams: {
        filters: { fileUrl: { $eq: fileUrl } },
        fields: ["id"],
        populate: { droplet: { fields: ["id"] } },
        pagination: { pageSize: 100, page: 1 },
      },
      cache: "no-store",
    });
    if (records?.some((r) => r.droplet?.id !== dropletId)) {
      return { ok: false, error: "forbidden" };
    }
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Could not verify edit access." };
  }

  try {
    // Local file deletion
    if (isLocal && fileUrl.startsWith("/uploads/")) {
      const relativePath = fileUrl.slice("/uploads/".length);
      const resolved = path.resolve(LOCAL_UPLOADS_DIR, relativePath);
      // Prevent path traversal — ensure resolved path stays inside uploads dir
      if (!resolved.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
        return { ok: false, error: "Invalid file path." };
      }
      try {
        await unlink(resolved);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== "ENOENT") throw err;
      }
      revalidateTag(CACHE_TAGS.datasets);
      return { ok: true, error: null };
    }

    const bucketName = process.env.AWS_S3_BUCKET_NAME!;
    const bucketUrl = process.env.AWS_S3_BUCKET_URL!;
    const prefix = bucketUrl.endsWith("/") ? bucketUrl : `${bucketUrl}/`;

    if (!fileUrl.startsWith(prefix)) {
      return { ok: false, error: "Invalid file URL." };
    }

    const key = fileUrl.slice(prefix.length);

    const response = await s3.send(
      new DeleteObjectCommand({ Bucket: bucketName, Key: key }),
    );

    if (
      response["$metadata"].httpStatusCode !== 204 &&
      response["$metadata"].httpStatusCode !== 200
    ) {
      return { ok: false, error: "Failed to delete dataset." };
    }
    revalidateTag(CACHE_TAGS.datasets);
    return { ok: true, error: null };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Failed to delete dataset." };
  }
}

export async function createAuthorizedUserWithState(
  _prevState: unknown,
  formData: FormData,
) {
  // Sign-in only here; createAuthorizedUser applies the role rule itself.
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  return createAuthorizedUser(formData);
}

/**
 * Deletes an uploaded image by file name. System Admin only (ODY-510): a file
 * name carries no droplet, so ownership can't be checked, and any author
 * could otherwise delete another author's image or a user's avatar. The
 * editor's clean-up calls this fire-and-forget, so authors just leave an
 * unused file behind.
 */
export async function deleteImage(fileName: string) {
<<<<<<< HEAD
  const gate = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!gate.ok) return { ok: false, error: gate.error };
  return removeImage(fileName);
=======
  try {
    if (isLocal) {
      const resolved = path.resolve(LOCAL_UPLOADS_DIR, fileName);
      if (!resolved.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
        return { ok: false, error: "Invalid file path" };
      }
      await unlink(resolved);
      return { ok: true, error: null };
    }

    const bucketName = process.env.AWS_S3_BUCKET_NAME!;
    const rootPath = process.env.AWS_S3_BUCKET_ROOT!;

    const uploadParams = {
      Bucket: bucketName,
      Key: `${rootPath}/${fileName}`,
    };

    const response = await s3.send(new DeleteObjectCommand(uploadParams));

    if (response["$metadata"].httpStatusCode != 204) {
      return { ok: false, error: "Failed to delete image" };
    }
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: "Failed to delete image" };
  }
>>>>>>> origin/develop
}

export async function setTimeZone(zone: string) {
  const auth = await requireRole([]);
  if (!auth.ok) {
    return { ok: false, error: auth.error };
  }
  const { user } = auth;
  // The timeZone enum rejects anything else, and Intl throws on it (ODY-627).
  if (!isTimeZone(zone)) {
    return { success: false, error: "invalid_time_zone" };
  }

  try {
    const response = await fetch(
      await strapiEntryUrl("authorized-users", {
        id: user.id,
        documentId: user.documentId,
      }),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            timeZone: zone,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to update timezone");
    }
    // Per-user only: timeZone is read solely through getAuthorizedUserByEmail
    // (the header's getCachedUser etc.), which carries CACHE_TAGS.user(email).
    // No global `users` list selects it, so other users' caches stay warm.
    revalidateTag(CACHE_TAGS.user(user.email));
    return { success: true };
  } catch (error) {
    console.error("Error updating timezone:", error);
    return { success: false, error };
  }
}

export async function deleteReport(id: string) {
  const auth = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!auth.ok) {
    return { ok: false, error: auth.error };
  }

  let reportUrl: string;
  try {
    reportUrl = await strapiEntryUrl("reports", id);
  } catch (err) {
    // A missing report used to come back as a 404 from Strapi.
    if (err instanceof StrapiEntryNotFoundError) {
      return { error: "Failed to delete report" };
    }
    throw err;
  }

  const response = await fetch(reportUrl, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
      ...STRAPI_RESPONSE_FORMAT_HEADER,
    },
  });

  if (!response.ok) {
    return { error: "Failed to delete report" };
  }

  revalidateTag(CACHE_TAGS.reports);
  return { success: true };
}

export async function createBugReport(formData: z.infer<typeof reportSchema>) {
  // The report button is in the footer of every page, so signed-out visitors
  // can send one (public, ODY-510). A signed-in caller is rate-limited by
  // email and tier, with the roles requireRole loads from Strapi, so a stale
  // or forged session can't raise the tier. Anyone else is limited by address
  // at the lowest tier.
  const gate = await requireRole([]);
  const limiter = gate.ok
    ? { key: gate.user.email, roles: gate.user.roles }
    : { key: `ip:${await callerAddress()}`, roles: [] };
  const parsed = reportSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid report.",
      data: null,
    };
  }

  try {
    const { sessionUrl, ...strapiData } = parsed.data; // sessionUrl excluded from Strapi

    const response = await fetch(STRAPI_API_URL + "/api/reports", {
      method: "POST",
      body: JSON.stringify({
        data: { ...strapiData, type: "bug", time: new Date().toISOString() },
      }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });
    const data = await response.json();

    if (!response.ok || (response.ok && data.error)) {
      const errorPath = data.error.details.errors[0].path[0];
      const errorMessage = `${data.error.message} (${errorPath})`;
      return { ok: false, error: errorMessage, data: null };
    }
    revalidateTag(CACHE_TAGS.reports);

    // Fire Linear issue creation — must not throw or block the return below
    await createLinearIssue({ ...strapiData, sessionUrl }, limiter);

    return { ok: true, data };
  } catch (err) {
    console.error(err);
    return { error: "Database Error: Failed to create bug report." };
  }
}

async function createLinearIssue(
  formData: Omit<z.infer<typeof reportSchema>, "sessionUrl"> & {
    sessionUrl?: string;
  },
  limiter: { key: string; roles: AuthorizedUserRoleTitle[] },
) {
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY || "placeholder",
  });

  // Rate-limit the AI call (gracefully falls back to placeholder on limit)
  let generatedSections = "";
  const rateLimited = !checkRateLimit(limiter.key, limiter.roles, "bug-report")
    .allowed;

  if (rateLimited) {
    // Skip AI — use placeholder sections below
  } else {
    try {
      const msg = await anthropic.messages.create({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: `You are a technical project manager writing a Linear bug ticket. Based on the bug description and page below, generate the following three sections in Markdown. Output only the three sections with no preamble or explanation.

## Acceptance Criteria
- How do we know it's done?
- [ ] [write 2-3 specific, testable criteria based on the bug]

## Steps to Reproduce Bug
- [write 3-5 specific steps someone could follow to reproduce this bug based on the description]

## Impact
[One sentence describing how this bug affects users or the system]

Bug description: "${formData.description}"
Page: "${formData.path}"`,
          },
        ],
      });
      generatedSections =
        msg.content[0].type === "text" ? msg.content[0].text : "";
    } catch (err) {
      console.error(
        "Anthropic generation failed, using placeholder sections:",
        err,
      );
    }
  }

  if (!generatedSections) {
    generatedSections = `## Acceptance Criteria
- How do we know it's done?
- [ ] [criteria #1]
- [ ] [criteria #2]

## Steps to Reproduce Bug
- [Step #1]
- [Step #2]
- [Step #3]

## Impact
Describe how this affects users, performance, or other parts of the system.`;
  }

  const description = `
## Overview
${formData.description}

**Page:** ${formData.path}

${generatedSections}

---
## 🎥 PostHog Session Replay
${formData.sessionUrl ? `[View session at time of report](${formData.sessionUrl})` : "Session replay not available"}
  `.trim();

  const mutation = `
    mutation {
      issueCreate(input: {
        title: "[Bug] ${formData.description.slice(0, 60).replace(/"/g, '\\"')}..."
        description: ${JSON.stringify(description)}
        teamId: "${process.env.LINEAR_TEAM_ID}"
        labelIds: ["${process.env.LINEAR_BUG_LABEL_ID}"]
        priority: 1
      }) {
        success
        issue { id identifier }
      }
    }
  `;

  try {
    const res = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: process.env.LINEAR_API_KEY ?? "",
      },
      body: JSON.stringify({ query: mutation }),
    });

    const result = await res.json();

    if (!result.data?.issueCreate?.success) {
      console.error("Linear issue creation failed:", JSON.stringify(result));
    }
  } catch (err) {
    console.error("Linear API call threw an error:", err);
  }
}

export async function createAccessRequest(
  formData: z.infer<typeof accessRequestSchema>,
) {
  // Open to people without an account (ODY-510), so it is allowlisted as
  // public. Unknown fields are stripped, and one address gets a few tries an
  // hour. The address comes from the proxy header, which the ALB sets.
  const parsed = accessRequestSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid request.",
      data: null,
    };
  }
  const limit = checkRateLimit(
    `ip:${await callerAddress()}`,
    [],
    "access-request",
  );
  if (!limit.allowed) {
    return {
      ok: false,
      error: formatRateLimitError(limit.retryAfterMs ?? 0),
      data: null,
    };
  }

  try {
    const response = await fetch(STRAPI_API_URL + "/api/access-requests", {
      method: "POST",
      body: JSON.stringify({ data: parsed.data }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });
    const data = await response.json();

    if (!response.ok || (response.ok && data.error)) {
      const errorPath = data.error.details.errors[0].path[0];
      const errorMessage = `${data.error.message} (${errorPath})`;
      return { ok: false, error: errorMessage, data: null };
    }
  } catch (err) {
    console.error(err);
    return { error: "Database Error: Failed to create access request." };
  }

  revalidateTag(CACHE_TAGS.accessRequests);
  redirect("/");
}

const DeleteAccessRequest = z.object({ id: z.string() });
export async function deleteAccessRequest(formData: FormData) {
  const gate = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  const { id } = DeleteAccessRequest.parse({
    id: formData.get("id"),
  });

  try {
    const response = await fetch(await strapiEntryUrl("access-requests", id), {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });
    const body = await readJsonOrNull(response);
    if (!response.ok || body?.error)
      return {
        ok: false,
        error: body?.error?.message ?? "Failed to delete access request.",
        data: null,
      };
  } catch (err) {
    if (err instanceof StrapiEntryNotFoundError) {
      // Same result as the 404 body Strapi used to return.
      return { ok: false, error: "Not Found", data: null };
    }
    console.error(err);
    return { error: "Database Error: Failed to delete access request." };
  }

  revalidateTag(CACHE_TAGS.accessRequests);
}

/**
 * Creates a new creation request
 */
export async function createCreationRequest(
  formData: Omit<z.infer<typeof creationRequestSchema>, "user">,
) {
  // The requester is always the caller: the form sends no user id, and any
  // `user` field a direct caller adds is stripped (ODY-510).
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  const parsed = creationRequestSchema.omit({ user: true }).safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid request.",
      data: null,
    };
  }

  try {
    // Map form field voyageNodeId to Strapi relation field voyageNode
    const { voyageNodeId, ...rest } = parsed.data;
    const user = { id: gate.user.id, documentId: gate.user.documentId };
    let userDocumentId: string;
    let voyageNodeDocumentId: string | null = null;
    let failingRelation = "user";
    try {
      userDocumentId = await resolveDocumentId("authorized-users", user);
      if (voyageNodeId) {
        failingRelation = "voyageNode";
        voyageNodeDocumentId = await resolveDocumentId(
          "voyage-nodes",
          voyageNodeId,
        );
      }
    } catch (err) {
      // Strapi used to reject a relation to a missing entry with a 400.
      if (err instanceof StrapiEntryNotFoundError) {
        return {
          ok: false,
          error: `${err.message} (${failingRelation})`,
          data: null,
        };
      }
      throw err;
    }
    const strapiData = {
      ...rest,
      user: userDocumentId,
      ...(voyageNodeDocumentId ? { voyageNode: voyageNodeDocumentId } : {}),
    };

    const response = await fetch(STRAPI_API_URL + "/api/creation-requests", {
      method: "POST",
      body: JSON.stringify({ data: strapiData }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });
    const data = await response.json();

    if (!response.ok || (response.ok && data.error)) {
      const errorPath = data.error.details.errors[0].path[0];
      const errorMessage = `${data.error.message} (${errorPath})`;
      return { ok: false, error: errorMessage, data: null };
    }

    revalidateTag(CACHE_TAGS.creationRequests);
    return { ok: true, data, error: null };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to create creation request.",
      data: null,
    };
  }
}

/**
 * Approves a creation request and grants Content Creator role to the user
 */
/**
 * Approves a creation request and grants Content Creator role to the user
 */
export async function approveCreationRequest(
  requestId: string,
  userId: number,
) {
  // --- Auth gate ---
  // This grants the Content Creator role to whatever `userId` it is handed.
  // Unguarded, a signed-in user could approve their own pending request — or
  // pass their own id outright — and self-promote past the review process.
  const auth = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!auth.ok) {
    return { ok: false, error: auth.error, data: null };
  }

  try {
    // First, get the current user with their roles
    // A missing user used to be a 404 here, handled by the !ok branch below.
    let userUrl: string | null = null;
    try {
      userUrl = await strapiEntryUrl(
        "authorized-users",
        userId,
        "populate=roles",
      );
    } catch (err) {
      if (!(err instanceof StrapiEntryNotFoundError)) throw err;
    }
    const userResponse = userUrl
      ? await fetch(userUrl, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
        })
      : null;

    if (!userResponse?.ok) {
      console.error("Failed to fetch user data");
      return {
        ok: false,
        error: "Failed to fetch user data",
        data: null,
      };
    }

    const userData = await userResponse.json();
    const currentRoles = userData.data.attributes.roles?.data || [];
    const currentRoleIds = currentRoles.map((role: { id: number }) => role.id);

    // Find the Content Creator role ID
    const rolesResponse = await fetch(
      `${STRAPI_API_URL}/api/authorized-user-roles?filters[title][$eq]=Content Creator`,
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    if (!rolesResponse.ok) {
      console.error("Failed to fetch Content Creator role");
      return {
        ok: false,
        error: "Failed to fetch Content Creator role",
        data: null,
      };
    }

    const rolesData = await rolesResponse.json();

    if (!rolesData.data || rolesData.data.length === 0) {
      console.error("Content Creator role not found");
      return {
        ok: false,
        error: "Content Creator role not found in system",
        data: null,
      };
    }

    const contentCreatorRole = rolesData.data[0];
    const contentCreatorRoleId = contentCreatorRole.id;

    // Add Content Creator role if not already present
    if (!currentRoleIds.includes(contentCreatorRoleId)) {
      // Relation values must be documentIds. The role entries already carry
      // theirs (raw Strapi response); resolveDocumentIds falls back to a lookup.
      let updateResponse: Response | null = null;
      try {
        const roleDocumentIds = await resolveDocumentIds(
          "authorized-user-roles",
          [...currentRoles, contentCreatorRole],
        );
        updateResponse = await fetch(
          await strapiEntryUrl("authorized-users", userId),
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
              ...STRAPI_RESPONSE_FORMAT_HEADER,
            },
            body: JSON.stringify({
              data: {
                roles: roleDocumentIds,
              },
            }),
          },
        );
      } catch (err) {
        if (!(err instanceof StrapiEntryNotFoundError)) throw err;
      }

      if (!updateResponse?.ok) {
        const errorData = updateResponse
          ? await updateResponse.json()
          : { error: { status: 404, message: "Not Found" } };
        console.error("Failed to update user roles:", errorData);
        return {
          ok: false,
          error: "Failed to update user roles",
          data: null,
        };
      }
    }

    // Fetch the creation request to check for a linked voyageNode before deleting
    const requestQuery = qs.stringify({
      populate: { voyageNode: { fields: ["id"] } },
    });
    // A missing request used to be a 404: no linked node, then the delete below fails.
    let requestUrl: string | null = null;
    let deleteUrl: string | null = null;
    try {
      requestUrl = await strapiEntryUrl(
        "creation-requests",
        requestId,
        requestQuery,
      );
      deleteUrl = await strapiEntryUrl("creation-requests", requestId);
    } catch (err) {
      if (!(err instanceof StrapiEntryNotFoundError)) throw err;
    }
    const requestResponse = requestUrl
      ? await fetch(requestUrl, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
        })
      : null;
    const requestData = requestResponse?.ok
      ? await requestResponse.json()
      : null;
    const voyageNodeId: number | null =
      requestData?.data?.attributes?.voyageNode?.data?.id ?? null;

    // Delete the creation request after approval
    const deleteResponse = deleteUrl
      ? await fetch(deleteUrl, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
        })
      : null;

    if (!deleteResponse?.ok) {
      console.error("Failed to delete creation request");
      return {
        ok: false,
        error: "Failed to delete creation request",
        data: null,
      };
    }

    // If the request was tied to a voyage node, auto-claim it for the applicant
    let claimError: string | null = null;
    if (voyageNodeId !== null) {
      try {
        const claim = await claimNodeForUser(voyageNodeId, userId);
        if (!claim.ok) {
          console.error(
            "Failed to auto-claim voyage node after approval:",
            claim.error,
          );
          claimError = claim.error ?? "unknown error";
        }
      } catch (claimErr) {
        console.error(
          "Failed to auto-claim voyage node after approval:",
          claimErr,
        );
        claimError = "unknown error";
      }
    }

    revalidateTag(CACHE_TAGS.users);
    revalidateTag(CACHE_TAGS.creationRequests);
    revalidateTag(CACHE_TAGS.authors);
    revalidateTag(CACHE_TAGS.voyages);
    if (claimError) {
      // The role is granted and the request is gone by now, so say that.
      return {
        ok: false,
        error: `Approved as Content Creator, but the voyage node was not claimed: ${claimError}`,
        data: null,
      };
    }
    return { ok: true, error: null, data: null };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to approve creation request.",
      data: null,
    };
  }
}

/**
 * Deletes a creation request
 */
export async function deleteCreationRequest(requestId: string) {
  const gate = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };

  try {
    const response = await fetch(
      await strapiEntryUrl("creation-requests", requestId),
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        error: "Failed to delete creation request",
        data: null,
      };
    }

    revalidateTag(CACHE_TAGS.creationRequests);
    return { ok: true, error: null, data: null };
  } catch (err) {
    if (err instanceof StrapiEntryNotFoundError) {
      // Same result as the 404 the DELETE used to return.
      return {
        ok: false,
        error: "Failed to delete creation request",
        data: null,
      };
    }
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to delete creation request.",
      data: null,
    };
  }
}

/**
 * Fetches all creation requests with user information
 */
export async function fetchCreationRequests(): Promise<CreationRequest[]> {
  // System Admin only (ODY-510). Callers are the admin pages, so a refused
  // caller gets an empty list instead of a crashed page.
  const gate = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!gate.ok) return [];

  try {
    let page = 1;
    const pageSize = 250;
    let allCreationRequests: CreationRequest[] = [];

    while (true) {
      const query = qs.stringify({
        populate: {
          user: {
            fields: ["firstName", "lastName", "email", "id"],
          },
          voyageNode: {
            fields: ["id", "label"],
            populate: { voyage: { fields: ["name"] } },
          },
        },
        pagination: {
          pageSize,
          page,
        },
      });

      const response = await fetch(
        `${STRAPI_API_URL}/api/creation-requests?${query}`,
        {
          headers: {
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          next: { tags: [CACHE_TAGS.creationRequests], revalidate: 900 },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Failed to fetch creation requests", data);
        break;
      }

      const creationRequests = flattenAttributes(data.data);

      allCreationRequests = allCreationRequests.concat(creationRequests);

      if (creationRequests.length < pageSize) break;
      page++;
    }

    return allCreationRequests;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch creation requests data.");
  }
}

const MAX_NOTEBOOK_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const NOTEBOOK_KEY_PATTERN = (rootPath: string) =>
  new RegExp(
    `^${rootPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/notebooks/[0-9a-f-]{36}\\.ipynb$`,
  );

/**
 * Saves notebook JSON content to S3.
 * Used for auto-saving .ipynb content extracted from the JupyterLite iframe.
 * If existingUrl is provided, overwrites the file at that key; otherwise creates a new object.
 * @param notebookJson - The .ipynb content as a JSON string
 * @param existingUrl - Optional S3 URL to overwrite (avoids creating new objects on every save)
 */
export async function saveNotebookContent(
  notebookJson: string,
  existingUrl?: string,
): Promise<{ ok: boolean; error: string | null; url: string | null }> {
  // Authoring roles only (ODY-510). Nothing in the app calls this yet and no
  // record ties a notebook object to a droplet or an enrollment, so neither
  // ownership can be checked. Until one does, learners are refused too.
  const gate = await requireRole(AUTHOR_ROLES);
  if (!gate.ok) return { ok: false, error: gate.error, url: null };

  try {
    // Validate size before parsing (cheap check first)
    if (Buffer.byteLength(notebookJson, "utf8") > MAX_NOTEBOOK_FILE_SIZE) {
      return {
        ok: false,
        error: "Notebook size exceeds the 10MB limit.",
        url: null,
      };
    }

    // Validate JSON structure — must have "cells" array and "metadata" object
    let parsed: unknown;
    try {
      parsed = JSON.parse(notebookJson);
    } catch {
      return {
        ok: false,
        error: "Invalid notebook: content is not valid JSON.",
        url: null,
      };
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as Record<string, unknown>).cells) ||
      typeof (parsed as Record<string, unknown>).metadata !== "object"
    ) {
      return {
        ok: false,
        error:
          'Invalid notebook: must have a "cells" array and a "metadata" object.',
        url: null,
      };
    }

    const bucketName = process.env.AWS_S3_BUCKET_NAME!;
    const rootPath = process.env.AWS_S3_BUCKET_ROOT!;
    const bucketUrl = process.env.AWS_S3_BUCKET_URL!;

    let s3Key: string;
    let returnUrl: string;

    if (existingUrl) {
      // Extract S3 key from the existing URL
      // URL format: {bucketUrl}/{rootPath}/notebooks/{filename}
      // Only an existing notebook object may be overwritten, never another
      // key in the bucket.
      const prefix = `${bucketUrl}/`;
      s3Key = existingUrl.startsWith(prefix)
        ? existingUrl.slice(prefix.length)
        : existingUrl;
      if (!NOTEBOOK_KEY_PATTERN(rootPath).test(s3Key)) {
        return { ok: false, error: "Invalid notebook URL.", url: null };
      }
      returnUrl = existingUrl;
    } else {
      const fileName = `${crypto.randomUUID()}.ipynb`;
      s3Key = `${rootPath}/notebooks/${fileName}`;
      returnUrl = `${bucketUrl}/${s3Key}`;
    }

    const uploadParams = {
      Bucket: bucketName,
      Key: s3Key,
      Body: Buffer.from(notebookJson, "utf8"),
      ContentType: "application/json",
      CacheControl: "public, no-cache",
    };

    const response = await s3.send(new PutObjectCommand(uploadParams));
    if (response["$metadata"].httpStatusCode !== 200) {
      return {
        ok: false,
        error: "Failed to upload notebook to S3.",
        url: null,
      };
    }

    return { ok: true, error: null, url: returnUrl };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Failed to save notebook content.",
      url: null,
    };
  }
}

/**
 * Fetches the signed-in user's own creation request (ODY-510: the user comes
 * from the session, never from an argument).
 * @returns The creation request if found, null otherwise
 */
export async function fetchCreationRequestByUser(): Promise<CreationRequest | null> {
  const gate = await requireRole([]);
  if (!gate.ok) return null;
  const userId = gate.user.id;

  try {
    const query = qs.stringify({
      filters: {
        user: {
          id: {
            $eq: userId,
          },
        },
      },
      populate: {
        user: {
          fields: ["firstName", "lastName", "email", "id"],
        },
      },
    });

    const response = await fetch(
      `${STRAPI_API_URL}/api/creation-requests?${query}`,
      {
        headers: {
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: { tags: [CACHE_TAGS.creationRequests], revalidate: 900 },
      },
    );

    if (!response.ok) {
      console.error("Failed to fetch creation request by user");
      return null;
    }

    const data = await response.json();

    if (!data.data || data.data.length === 0) {
      return null;
    }

    // Return the first (and should be only) creation request for this user
    const flattened = flattenAttributes([data.data[0]]);
    return flattened[0];
  } catch (error) {
    console.error("Database Error:", error);
    return null;
  }
}

/**
 * Uploads a dataset file. The form must carry the `dropletId` it will attach
 * to, and the caller needs write rights on that droplet (ODY-510).
 */
export async function uploadDataset(formData: FormData) {
  const gate = await requireRole(AUTHOR_ROLES);
  if (!gate.ok) return { ok: false, error: gate.error, url: null };
  const dropletId = parseDropletId(formData.get("dropletId"));
  if (dropletId === null) {
    return { ok: false, error: "forbidden", url: null };
  }
  const check = await checkDropletContentWrite(gate.user, dropletId);
  if (!check.ok) return { ok: false, error: check.error, url: null };

  const file = formData.get("file") as File | null;

  if (!file || file.size === 0) {
    return { ok: false, error: "No file provided.", url: null };
  }

  if (file.size > MAX_DATASET_FILE_SIZE) {
    return {
      ok: false,
      error: "File exceeds the 25MB maximum size limit.",
      url: null,
    };
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_DATASET_EXTENSIONS.has(extension)) {
    return {
      ok: false,
      error: "Unsupported file type. Please upload a CSV, JSON, or XLSX file.",
      url: null,
    };
  }

  try {
    const fileName = `${crypto.randomUUID()}-${encodeURIComponent(file.name)}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    if (isLocal) {
      await mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
      await writeFile(path.join(LOCAL_UPLOADS_DIR, fileName), buffer);
      return { ok: true, error: null, url: `/uploads/${fileName}` };
    }

    const bucketName = process.env.AWS_S3_BUCKET_NAME!;
    const rootPath = process.env.AWS_S3_BUCKET_ROOT!;

    const response = await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: `${rootPath}/${fileName}`,
        Body: buffer,
        ContentType: file.type || "application/octet-stream",
        CacheControl: "public, max-age=604800, immutable",
      }),
    );

    if (response["$metadata"].httpStatusCode !== 200) {
      return { ok: false, error: "Failed to upload dataset.", url: null };
    }

    return {
      ok: true,
      error: null,
      url: `${process.env.AWS_S3_BUCKET_URL}/${rootPath}/${fileName}`,
    };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Failed to upload dataset.", url: null };
  }
}
