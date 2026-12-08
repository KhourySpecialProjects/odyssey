"use server";

import { Droplet } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import { fetchAPI, STRAPI_RESPONSE_FORMAT_HEADER } from "../utils";
import { revalidateTag } from "next/cache";
import { DropletSchema } from "../validations/droplet";
import { z } from "zod";
import { requireRole } from "../auth/require-role";
import { withAuth, assertOwner } from "../auth/guards";
import {
  checkDropletContentWrite,
  checkDropletDelete,
  checkDropletUpdate,
  checkPublishDraft,
  loadDropletForWrite,
} from "../auth/review-freeze";
import { getEnrollmentByUserAndDroplet } from "./enrollment-server";
import { CACHE_TAGS } from "../cache-tags";
import { LESSON_BLOCKS_POPULATE } from "./lesson-populates";
import { USER_POPULATES } from "./user-populates";
import {
  type EntryRef,
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "../strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";
import { REVIEW_FROZEN_ERROR } from "@/lib/review-roles";
import { CONTENT_CREATING_ROLES } from "@/lib/auth/content-roles";
import { checkDropletRead } from "@/lib/auth/droplet-read";
import { formatName } from "@/lib/author-names";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { revalidatePublishedEdit } from "@/lib/revalidate-publish";

const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Gets the first 25 Droplets matching the specified criteria, unless overridden by `options`.
 * @param options Strapi query modifiers.
 * @returns The matching Droplets.
 */
export async function getDroplets({
  sort,
  filters = { isHidden: false },
  pagination = { pageSize: 100, page: 1 },
  populate = {
    tags: true,
    lessons: {
      fields: ["id", "name", "slug"],
    },
  },
  fields = ["*"],
}: StrapiRequestParams = {}): Promise<Droplet[]> {
  const path = `/droplets`;
  const urlParams = {
    sort,
    filters,
    populate,
    fields,
    pagination,
  };
  const retVal = await fetchAPI<Droplet[]>(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
  });
  return retVal;
}

/**
 * Gets the desired Droplet by its unique slug.
 * @param slug The unique slug of the desired Droplet.
 * @param options Strapi query modifiers.
 * @returns The Droplet.
 */
export async function getDropletBySlug<T extends Partial<Droplet> = Droplet>(
  slug: string,
  {
    sort,
    filters,
    populate = {},
    fields = ["*", "isHidden", "originalDropletId"],
  }: StrapiRequestParams = {},
): Promise<T> {
  const path = `/droplets`;
  const resolvedPopulate = typeof populate === "object" ? populate : {};
  const existingLessons =
    resolvedPopulate && typeof resolvedPopulate === "object"
      ? (resolvedPopulate as Record<string, unknown>).lessons ?? {}
      : {};
  const urlParams = {
    sort,
    filters: { ...filters, slug },
    populate: {
      ...resolvedPopulate,
      lessons: {
        ...(typeof existingLessons === "object" ? existingLessons : {}),
        sort: ["orderIndex:asc"],
      },
    },
    fields,
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  return await fetchAPI<T[]>(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
  }).then((droplets) => droplets[0]);
}

/**
 * Gets the desired Droplet by its id.
 * @param id The id of the desired Droplet.
 * @param options Strapi query modifiers.
 * @param fresh Skip the data cache. Publishing an edit diffs the latest saved
 * lessons, and lesson autosaves skip revalidation, so a cached read can be stale.
 * @returns The Droplet.
 */
export async function getDropletById<T extends Partial<Droplet> = Droplet>(
  id: number,
  {
    sort,
    filters,
    populate = {},
    fields = ["*", "isHidden", "originalDropletId"],
  }: StrapiRequestParams = {},
  { fresh = false }: { fresh?: boolean } = {},
): Promise<T> {
  // Strapi v5 single-entry routes take a documentId, so read through the list
  // endpoint with an id filter instead. That needs no lookup, which also keeps
  // this safe to call while a page renders.
  const path = `/droplets`;
  const urlParams = {
    sort,
    filters: { ...filters, id: { $eq: id } },
    populate,
    fields,
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  const droplets = await fetchAPI<T[]>(path, {
    urlParams,
    ...(fresh
      ? { cache: "no-store" as const }
      : { next: { tags: [CACHE_TAGS.droplets], revalidate: 900 } }),
  });
  const droplet = droplets?.[0];
  if (!droplet) {
    // Keep the failure a missing droplet used to produce (a 404 from /droplets/:id).
    const error = new Error(`Failed to fetch data: HTTP error! status: 404`);
    console.error("Fetch error:", error);
    throw error;
  }
  return droplet;
}

const EXPORT_POPULATE = {
  authorized_users: { fields: ["firstName", "lastName"] },
  learningObjectives: { fields: ["objective"] },
  nextSteps: { fields: ["label", "url"] },
  prerequisites: { fields: ["name"] },
  postrequisites: { fields: ["name"] },
  tags: { fields: ["name"] },
  lessons: {
    fields: ["*"],
    populate: {
      blocks: {
        on: {
          "droplets.generic": { fields: ["content"] },
          "droplets.expandable": { fields: ["title", "content"] },
          "droplets.callout": {
            fields: ["content", "type", "color", "iconEnabled"],
          },
          "droplets.video": { fields: ["url"] },
          "droplets.quiz": {
            populate: {
              questions: { populate: { answerOptions: true } },
            },
          },
          "droplets.open-ended-quiz": {
            populate: { questions: true },
          },
        },
      },
    },
  },
};

/**
 * The droplet a person exports as Markdown, with a fixed set of fields. Only
 * a droplet the caller may read comes back (a draft only for its authors,
 * System Admins and Content Editors).
 */
export async function getDropletForExport(
  slug: string,
): Promise<Droplet | null> {
  const gate = await requireRole([]);
  if (!gate.ok) return null;
  const droplet = await getDropletBySlug<Droplet>(slug, {
    populate: EXPORT_POPULATE,
  });
  if (!droplet) return null;
  const read = await checkDropletRead(gate.user, droplet.id);
  return read.ok ? droplet : null;
}

/** The published droplets a group can add: a fixed query for the add dialog. */
export async function getAddableDroplets(): Promise<Droplet[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  return getDroplets({ filters: { isHidden: false, status: "published" } });
}

/**
 * Whether a droplet with this name exists, for the new droplet form. Gives back
 * only what the form shows: the status, the slug of a published one and the
 * first author's name of a draft.
 */
export async function findDropletByName(name: string) {
  const gate = await requireRole(CONTENT_CREATING_ROLES);
  if (!gate.ok) return null;
  const [found] = await fetchAPI<Droplet[]>("/droplets", {
    urlParams: {
      filters: { name: name.trim() },
      fields: ["slug", "status"],
      populate: { authorized_users: USER_POPULATES.authorName },
      pagination: { pageSize: 1, page: 1 },
    },
    cache: "no-store",
  });
  if (!found) return null;
  const isDraft = found.status === "draft";
  const first = found.authorized_users?.[0];
  return {
    isDraft,
    slug: isDraft ? null : found.slug,
    authorName: isDraft && first ? formatName(first) || null : null,
  };
}

// Drafts and in-review droplets are for the people who review them.
const DRAFT_READER_ROLES = [
  AuthorizedUserRoleTitle.SysAdmin,
  AuthorizedUserRoleTitle.ContentEditor,
];

export async function getDraftDroplets(): Promise<Droplet[]> {
  const gate = await requireRole(DRAFT_READER_ROLES);
  if (!gate.ok) return [];
  return await getDroplets({
    filters: { status: "draft" },
  });
}

export async function getInReviewDroplets(): Promise<Droplet[]> {
  const gate = await requireRole(DRAFT_READER_ROLES);
  if (!gate.ok) return [];
  return await getDroplets({
    filters: { inReview: true, status: "draft" },
    populate: {
      tags: true,
      lessons: { fields: ["id", "name", "slug"] },
      authorized_users: USER_POPULATES.authorName,
      submittedBy: USER_POPULATES.authorName,
    },
  });
}

/**
 * Gets all published, visible droplets with fun facts. A fixed query: callers
 * choose nothing, and drafts never come back.
 * @returns The matching Droplets.
 */
export async function getRandomFunFactDroplet(): Promise<Droplet[]> {
  return fetchAPI<Droplet[]>("/droplets", {
    urlParams: {
      filters: {
        isHidden: false,
        funFact: { $ne: null },
        status: "published",
      },
      fields: ["id", "name", "slug", "funFact"],
      pagination: { pageSize: 1000, page: 1 },
    },
    next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
  });
}

export async function updateDropletFunFact(fact: string, dropletId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const check = await checkDropletContentWrite(gate.user, dropletId);
  if (!check.ok) return { success: false, error: check.error };

  try {
    const response = await fetch(await strapiEntryUrl("droplets", dropletId), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          funFact: fact,
        },
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to update fun fact");
    }
    revalidateTag(CACHE_TAGS.droplets);
    return { success: true };
  } catch (error) {
    console.error("Error updating fun fact:", error);
    return { success: false, error };
  }
}

export async function deepDeleteDroplet(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  // The write rule, and authors may delete only unpublished droplets.
  const check = await checkDropletDelete(gate.user, id);
  if (!check.ok) return { ok: false, error: check.error, data: null };
  const { refuseInReview, refusePublished } = check;
  return deleteDropletRecord(id, {
    refuseInReview,
    refusePublished,
  });
}

/**
 * Raw delete with no auth. Only call it after the caller has been checked.
 * Strapi deletes the lessons and the droplet in one transaction and, with
 * the flags, re-checks review and published state under a row lock.
 */
async function deleteDropletRecord(
  id: number,
  flags: { refuseInReview: boolean; refusePublished: boolean },
) {
  try {
    const response = await fetch(
      `${STRAPI_API_URL}/api/droplets/${await resolveDocumentId("droplets", id)}/deep-delete`,
      {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          refuseInReview: flags.refuseInReview,
          refusePublished: flags.refusePublished,
        }),
      },
    );

    const body = await readJsonOrNull(response);

    if (!response.ok) {
      // The droplet went into review after the frontend check.
      if (response.status === 409) {
        return { ok: false, error: REVIEW_FROZEN_ERROR, data: null };
      }
      return { ok: false, error: "Failed to delete droplet.", data: null };
    }

    revalidateTag(CACHE_TAGS.authors);
    revalidateTag(CACHE_TAGS.droplets);
    // The lessons went with the droplet; getLessonBySlug is tagged only with
    // `lesson`, so flush it here.
    revalidateTag(CACHE_TAGS.lesson);
    revalidateTag(CACHE_TAGS.allEnrollments);
    revalidateTag(CACHE_TAGS.playlists);
    revalidateTag(CACHE_TAGS.allGroups);
    revalidateTag(CACHE_TAGS.allUserContent);
    revalidateTag(CACHE_TAGS.allUserDashboards);
    return { ok: true, error: null, data: body?.data ?? null };
  } catch (err) {
    // The droplet is already gone.
    if (err instanceof StrapiEntryNotFoundError) {
      return { ok: false, error: "Failed to delete droplet.", data: null };
    }
    console.error(err);
    return { error: "Database Error: Failed to Delete Droplet." };
  }
}

/**
 * Relation values for a droplet write, as documentIds. Everything in `data` may
 * come from a client, so it is resolved from its numeric id only.
 */
async function dropletRelationData(
  data: Partial<z.infer<typeof DropletSchema>>,
): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  if (data.authorized_users) {
    out.authorized_users = await resolveDocumentIds(
      "authorized-users",
      data.authorized_users,
    );
  }
  if (data.tagIds) {
    out.tags = await resolveDocumentIds("tags", data.tagIds);
  }
  if (data.prerequisiteIds) {
    out.prerequisites = await resolveDocumentIds(
      "droplets",
      data.prerequisiteIds,
    );
  }
  if (data.postrequisiteIds) {
    out.postrequisites = await resolveDocumentIds(
      "droplets",
      data.postrequisiteIds,
    );
  }
  if (data.lessons) {
    out.lessons = await resolveDocumentIds(
      "lessons",
      data.lessons.map((lesson) => lesson.id),
    );
  }
  if (data.datasets !== undefined) {
    // Only entries that point at a dataset are relations; anything else is sent as is.
    const isRef = (d: unknown): d is EntryRef =>
      typeof d === "number" ||
      (typeof d === "object" && d !== null && ("documentId" in d || "id" in d));
    // Reduce each ref to its numeric id; a ref with no id is rejected.
    const toId = (d: EntryRef) => (typeof d === "object" ? { id: d.id } : d);
    const entries = data.datasets as unknown[];
    const resolved = await resolveDocumentIds(
      "datasets",
      entries.filter(isRef).map(toId),
    );
    let next = 0;
    out.datasets = entries.map((d) => (isRef(d) ? resolved[next++] : d));
  }
  return out;
}

export async function updateDroplet(
  id: number,
  data: Partial<z.infer<typeof DropletSchema>>,
  options: { regenerateSlug?: boolean } = {
    regenerateSlug: false,
  },
) {
  return withAuth([], async (user) => {
    const check = await checkDropletUpdate(user, id, data, options);
    if (!check.ok) return { ok: false, error: check.error, data: null };
    return applyDropletUpdate(id, data, options);
  });
}

/** The body of updateDroplet. Not exported, so it isn't a server action. */
async function applyDropletUpdate(
  id: number,
  data: Partial<z.infer<typeof DropletSchema>>,
  options: { regenerateSlug?: boolean },
) {
  try {
    const relationData = await dropletRelationData(data).catch((err) => {
      if (err instanceof StrapiEntryNotFoundError) return err;
      throw err;
    });
    if (relationData instanceof StrapiEntryNotFoundError) {
      // Same result as Strapi rejecting a relation that does not exist.
      return { ok: false, error: relationData.message, data: null };
    }

    const dataToSend: Record<string, unknown> = {
      ...(data.name && { name: data.name }),
      ...(data.slug && { slug: data.slug }),
      ...(data.focusArea && { focusArea: data.focusArea }),
      ...(data.type && { type: data.type }),
      ...(data.difficulty !== undefined && {
        difficulty: data.difficulty || null,
      }),
      ...(data.isHidden !== undefined && { isHidden: data.isHidden }),
      ...(data.presentationEnabled !== undefined && {
        presentationEnabled: data.presentationEnabled,
      }),
      ...(data.learningObjectives && {
        learningObjectives: data.learningObjectives.map((obj) => ({
          objective: obj,
        })),
      }),
      ...(data.nextSteps && { nextSteps: data.nextSteps }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.overview !== undefined && { overview: data.overview }),
      ...relationData,
      ...(data.status !== undefined && { status: data.status }),
    };

    dataToSend.regenerateSlug = options.regenerateSlug;

    let dropletUrl: string;
    try {
      dropletUrl = await strapiEntryUrl("droplets", id);
    } catch (err) {
      // Same result as the 404 Strapi used to return for a missing droplet.
      if (err instanceof StrapiEntryNotFoundError) {
        console.error("Update failed with error:", "Not Found");
        return { ok: false, error: "Not Found", data: null };
      }
      throw err;
    }
    const response = await fetch(dropletUrl, {
      method: "PUT",
      body: JSON.stringify({ data: dataToSend }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });
    const responseData = await response.json();

    if (!response.ok || (response.ok && responseData.error)) {
      // Better error handling
      let errorMessage = responseData.error?.message || "Unknown error";

      // Try to get detailed error path if it exists
      try {
        if (responseData.error?.details?.errors?.[0]?.path?.[0]) {
          const errorPath = responseData.error.details.errors[0].path[0];
          errorMessage = `${responseData.error.message} (${errorPath})`;
        }
      } catch {
        // If we can't access the error path, just use the main error message
      }

      console.error("Update failed with error:", errorMessage);
      console.error(
        "Full error response:",
        JSON.stringify(responseData, null, 2),
      );
      return { ok: false, error: errorMessage, data: null };
    }

    // Draft saves (the editor autosaves on a 1s debounce) skip sweeps for
    // caches that can never contain a status="draft" droplet:
    //  - playlists / user-dashboard: every playlist droplet picker only offers
    //    published droplets, and no app flow moves a droplet back to "draft".
    //  - groups: the group droplet picker excludes drafts.
    //  - authors: creator lists only hold droplet ids, so they change only
    //    when authorized_users changes.
    // Still swept: droplets (the editor reads through it), enrollments
    // (/d/[slug] has no status gate, so drafts can have enrollments), and
    // user-content (every co-author's /my-content lists the draft).
    // A save that sets `status` always gets the full sweep, since the
    // previous status is unknown here.
    const isDraftSave =
      data.status === undefined &&
      responseData.data?.attributes?.status === "draft";

    revalidateTag(CACHE_TAGS.droplets);
    if (!isDraftSave || data.authorized_users) {
      revalidateTag(CACHE_TAGS.authors);
    }
    revalidateTag(CACHE_TAGS.allEnrollments);
    if (!isDraftSave) {
      revalidateTag(CACHE_TAGS.playlists);
      revalidateTag(CACHE_TAGS.allGroups);
      revalidateTag(CACHE_TAGS.allUserDashboards);
    }
    // Publishing a claimed voyage droplet finishes the claim (the droplet
    // lifecycle marks its voyage node "authored"), so voyage maps must refetch.
    if (data.status === "published") {
      revalidateTag(CACHE_TAGS.voyages);
    }
    revalidateTag(CACHE_TAGS.allUserContent);

    return { ok: true, error: null, data: responseData.data };
  } catch (err) {
    console.error("Exception in updateDroplet:", err);
    return {
      ok: false,
      error: "Database Error: Failed to update droplet.",
      data: null,
    };
  }
}

export async function togglePresentationEnabled(
  dropletId: number,
  enabled: boolean,
) {
  return withAuth([], async (user) => {
    const droplet = await getDropletById(dropletId, {
      fields: ["id"],
      populate: { authorized_users: { fields: ["id"] } },
    });

    const owner = assertOwner(
      droplet?.authorized_users?.map((u) => u.id),
      user,
    );
    if (!owner.ok) return { ok: false, error: owner.error, data: null };

    return applyDropletUpdate(
      dropletId,
      { presentationEnabled: enabled },
      { regenerateSlug: false },
    );
  });
}

export async function archiveDroplet(dropletId: number, archiveState: boolean) {
  // Archiving only ever touches the caller's own enrollment.
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  try {
    const enrollment = await getEnrollmentByUserAndDroplet(
      gate.user.id,
      dropletId,
    );
    if (!enrollment) throw new Error("Not enrolled in this droplet");
    // The fetched enrollment carries its documentId, so this needs no lookup.
    // A missing one throws StrapiEntryNotFoundError, which the catch below
    // turns into the same failure result the old 404 produced.
    const response = await fetch(
      await strapiEntryUrl("enrollments", enrollment),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            isArchived: archiveState,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to archive droplet");
    }
    revalidateTag(CACHE_TAGS.enrollments(gate.user.id));
    return { success: true };
  } catch (error) {
    console.error("Error archiving droplet:", error);
    return { success: false, error };
  }
}

export async function setDropletHidden(dropletId: number, hidden: boolean) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };

  try {
    const droplet = await getDropletById(dropletId, {
      fields: ["id"],
      populate: { authorized_users: { fields: ["id"] } },
    });

    const owner = assertOwner(
      droplet?.authorized_users?.map((u) => u.id),
      gate.user,
    );
    if (!owner.ok) return { success: false, error: "forbidden" };

    const result = await applyDropletUpdate(
      dropletId,
      { isHidden: hidden },
      { regenerateSlug: false },
    );
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    return { success: true };
  } catch (error) {
    console.error("Error setting droplet hidden:", error);
    return { success: false, error };
  }
}

// Strapi v5 checks a uid (format and uniqueness) before beforeCreate replaces
// it with one made from the name, so creates send this placeholder. slugify
// never makes a "~", so no saved slug can equal it (ODY-869). A fixed word
// like "random" broke every create once something was named "Random".
const SLUG_PLACEHOLDER = "pending~slug";

export async function createNewTag(tag: string) {
  const gate = await requireRole(CONTENT_CREATING_ROLES);
  if (!gate.ok) return { success: false, error: gate.error };
  const name = tag.trim();
  if (!name) return { success: false, error: "Enter a tag name" };
  try {
    const response = await fetch(`${STRAPI_API_URL}/api/tags`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: { name, slug: SLUG_PLACEHOLDER },
      }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      console.error("adding tag failed:", JSON.stringify(body));
      const errors: { path?: string[]; message?: string }[] =
        body?.error?.details?.errors ?? [];
      const nameTaken = errors.some(
        (e) => e.path?.[0] === "name" && e.message?.includes("unique"),
      );
      return {
        success: false,
        error: nameTaken
          ? `A tag named "${name}" already exists`
          : `Couldn't create the tag "${name}". Please try again.`,
      };
    }

    const result = await response.json();
    const createdTag = result.data;

    revalidateTag(CACHE_TAGS.tags);
    return {
      success: true,
      data: {
        id: createdTag.id,
        name: createdTag.attributes.name,
        slug: createdTag.attributes.slug,
        droplets: [],
      },
    };
  } catch (error) {
    console.error("Error adding tag:", error);
    return { success: false, error: "Failed to process request" };
  }
}

const CreateDropletSchema = DropletSchema.pick({
  name: true,
  focusArea: true,
  type: true,
  tagIds: true,
  learningObjectives: true,
  difficulty: true,
})
  .extend({ name: z.string().trim().min(2).max(100) })
  .partial({
    focusArea: true,
    difficulty: true,
    tagIds: true,
    learningObjectives: true,
  });

// Applied when the caller omits them; the author edits all of these on the draft screen.
const NEW_DROPLET_DEFAULT_FOCUS_AREA = "technical";

export async function createDroplet(data: z.infer<typeof CreateDropletSchema>) {
  const gate = await requireRole(CONTENT_CREATING_ROLES);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  // The creator is always the caller, never a client-supplied id.
  const author = gate.user;
  const parsed = CreateDropletSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: "Invalid droplet details.", data: null };
  }
  try {
    const dataToSend = {
      name: parsed.data.name,
      slug: SLUG_PLACEHOLDER,
      focusArea: data.focusArea ?? NEW_DROPLET_DEFAULT_FOCUS_AREA,
      type: data.type,
      ...(data.difficulty ? { difficulty: data.difficulty } : {}),
      // Strapi v5 relation writes take documentIds.
      tags: {
        connect: await resolveDocumentIds("tags", data.tagIds ?? []),
      },
      authorized_users: {
        connect: [await resolveDocumentId("authorized-users", author)],
      },

      learningObjectives: (data.learningObjectives ?? []).map((obj) => ({
        objective: obj,
      })),
    };

    // ensure no duplicate droplets made regardless of casing from the $eqi
    const existingDroplets = await getDroplets({
      filters: { name: { $eqi: parsed.data.name } },
      fields: ["name"],
      pagination: { pageSize: 1, page: 1 },
    });

    if (existingDroplets && existingDroplets.length > 0) {
      return {
        ok: false,
        error: "This attribute must be unique (name)",
        data: null,
      };
    }

    const response = await fetch(STRAPI_API_URL + "/api/droplets", {
      method: "POST",
      body: JSON.stringify({ data: dataToSend }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    const responseData = await response.json().catch(() => null);

    if (!response.ok || responseData?.error) {
      // Not every rejection names a field (a 403 or 500 doesn't), so read the
      // path only when it's there (ODY-868).
      console.error("Creating droplet failed:", JSON.stringify(responseData));
      const message = responseData?.error?.message ?? `HTTP ${response.status}`;
      const errorPath = responseData?.error?.details?.errors?.[0]?.path?.[0];
      const errorMessage = errorPath ? `${message} (${errorPath})` : message;
      return { ok: false, error: errorMessage, data: null };
    }
    revalidateTag(CACHE_TAGS.authors);
    revalidateTag(CACHE_TAGS.droplets);
    // The creator is the new droplet's only author, and a brand-new droplet
    // isn't in anyone's playlists, so only their /my-content changes.
    revalidateTag(CACHE_TAGS.userContent(author.id));
    return { ok: true, error: null, data: responseData.data };
  } catch (err) {
    // Same result as Strapi rejecting a tag or author that does not exist.
    if (err instanceof StrapiEntryNotFoundError) {
      return { ok: false, error: err.message, data: null };
    }
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to create droplet.",
      data: null,
    };
  }
}

// Strapi's reason for a rejected write, e.g. "blocks[2].color must be defined."
// The first detailed error carries the full field path; error.message alone
// says "2 errors occurred" when there are several. Falls back to the status
// when the body isn't JSON (e.g. a proxy's error page).
async function readStrapiError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    console.error("Strapi error:", JSON.stringify(body, null, 2));
    const error = body?.error;
    const details = error?.details?.errors;
    if (Array.isArray(details) && details[0]?.message) {
      const more =
        details.length > 1 ? ` (and ${details.length - 1} more)` : "";
      return `${details[0].message}${more}`;
    }
    if (typeof error === "string") return error;
    if (error?.message) return error.message;
  } catch {
    // Not JSON
  }
  return `HTTP ${response.status}`;
}

export async function duplicateDroplet(dropletId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  // The copy makes the caller a co-author, so only people who may edit the
  // droplet can make one: an author, a System Admin or a Content Editor.
  // Copying doesn't change the original, so the review freeze doesn't apply.
  let source: Awaited<ReturnType<typeof loadDropletForWrite>>;
  try {
    source = await loadDropletForWrite(dropletId);
  } catch {
    return { ok: false, error: "Could not verify edit access.", data: null };
  }
  if (!source) return { ok: false, error: "Not Found", data: null };
  const owner = assertOwner(source.ownerIds, gate.user, {
    bypassRoles: [
      AuthorizedUserRoleTitle.SysAdmin,
      AuthorizedUserRoleTitle.ContentEditor,
    ],
  });
  if (!owner.ok) return { ok: false, error: owner.error, data: null };
  const author = gate.user;
  try {
    // Fetch the original droplet with all its data. Read it fresh: edits made
    // directly to a live droplet autosave without revalidating, so a cached read
    // could clone stale content that publish would later write back.
    const originalDroplet = await getDropletById<Droplet>(
      dropletId,
      {
        fields: ["*"],
        populate: {
          tags: true,
          learningObjectives: true,
          authorized_users: { fields: ["id"] },
          lessons: {
            fields: ["*"], // Add this to get all lesson fields including blocksV2 and blocksVersion
            populate: LESSON_BLOCKS_POPULATE,
            sort: ["orderIndex:asc"],
          },
          prerequisites: true,
          postrequisites: true,
          nextSteps: true,
        },
      },
      { fresh: true },
    );

    if (!originalDroplet) {
      throw new Error("Original droplet not found");
    }

    console.log("Checking for existing edit draft...");
    console.log("Current user ID:", author.id);
    console.log("Original droplet ID:", dropletId);
    console.log("Original droplet name:", originalDroplet.name);

    // Check if an edit draft already exists - simplified approach
    try {
      // Get all drafts with this originalDropletId
      const url = `${STRAPI_API_URL}/api/droplets?filters[originalDropletId][$eq]=${dropletId}&filters[status][$eq]=draft&populate[authorized_users][fields][0]=id&fields[0]=id&fields[1]=name&fields[2]=slug&fields[3]=originalDropletId`;

      console.log("Checking URL:", url);

      const existingDraftsResponse = await fetch(url, {
        headers: {
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      });

      const existingDraftsData: {
        data?: {
          id: number;
          attributes: {
            name?: string;
            slug?: string;
            authorized_users?: { data?: { id: number }[] };
          };
        }[];
      } = await existingDraftsResponse.json();

      console.log("API Response status:", existingDraftsResponse.status);
      console.log("API Response:", JSON.stringify(existingDraftsData, null, 2));

      if (existingDraftsResponse.ok && existingDraftsData.data) {
        console.log(
          `Found ${existingDraftsData.data.length} draft(s) with originalDropletId=${dropletId}`,
        );

        for (const draft of existingDraftsData.data) {
          console.log("Checking draft:", {
            id: draft.id,
            name: draft.attributes?.name,
            slug: draft.attributes?.slug,
            authorizedUsers: draft.attributes?.authorized_users?.data?.map(
              (u) => u.id,
            ),
          });

          const authorizedUserIds =
            draft.attributes?.authorized_users?.data?.map((u) => u.id) || [];
          console.log("Draft authorized users:", authorizedUserIds);
          console.log(
            "Current user is authorized?",
            authorizedUserIds.includes(author.id),
          );

          if (authorizedUserIds.includes(author.id)) {
            console.log(
              "✓ Found existing edit draft for current user:",
              draft.id,
            );

            return {
              ok: true,
              error: null,
              data: {
                id: draft.id,
                attributes: {
                  slug: draft.attributes.slug,
                  name: draft.attributes.name,
                },
              },
              isExisting: true,
            };
          }
        }

        console.log("No drafts found where current user is authorized");
      }
    } catch (error) {
      console.error("Error checking for existing draft:", error);
    }

    console.log("No existing draft found, creating new one...");

    // Get existing authors and add current user if not already included
    const existingAuthorIds =
      originalDroplet.authorized_users?.map((u) => u.id) || [];
    const authorIds = existingAuthorIds.includes(author.id)
      ? existingAuthorIds
      : [...existingAuthorIds, author.id];

    console.log("Authors for new draft:", authorIds);

    // Generate a truly unique slug
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 15);
    const uniqueSlug = `draft-${timestamp}-${randomSuffix}`;

    // Create the new droplet with [EDIT] prefix and store original droplet ID
    const newDropletData = {
      name: `[EDIT] ${originalDroplet.name}`,
      slug: uniqueSlug,
      focusArea: originalDroplet.focusArea,
      type: originalDroplet.type,
      ...(originalDroplet.difficulty
        ? { difficulty: originalDroplet.difficulty }
        : {}),
      description: originalDroplet.description,
      overview: originalDroplet.overview,
      status: "draft",
      originalDropletId: dropletId,
      // Strapi v5 relation writes take documentIds. These are fetched entities,
      // so they carry theirs and no lookup is needed.
      tags: {
        connect: await resolveDocumentIds("tags", originalDroplet.tags ?? []),
      },
      authorized_users: {
        connect: await resolveDocumentIds("authorized-users", [
          ...(originalDroplet.authorized_users ?? []),
          ...(existingAuthorIds.includes(author.id) ? [] : [author]),
        ]),
      },
      learningObjectives:
        originalDroplet.learningObjectives?.map((obj) => ({
          objective: obj.objective,
        })) || [],
      prerequisites: {
        connect: await resolveDocumentIds(
          "droplets",
          originalDroplet.prerequisites ?? [],
        ),
      },
      postrequisites: {
        connect: await resolveDocumentIds(
          "droplets",
          originalDroplet.postrequisites ?? [],
        ),
      },
      nextSteps: originalDroplet.nextSteps || [],
    };

    console.log("Creating droplet with slug:", uniqueSlug);

    // Create the new droplet
    const dropletResponse = await fetch(STRAPI_API_URL + "/api/droplets", {
      method: "POST",
      body: JSON.stringify({ data: newDropletData }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    const dropletResponseData = await dropletResponse.json();

    if (!dropletResponse.ok || dropletResponseData.error) {
      console.error(
        "Droplet creation error details:",
        JSON.stringify(dropletResponseData, null, 2),
      );
      throw new Error(
        dropletResponseData.error?.message || "Failed to create droplet",
      );
    }

    const newDropletId = dropletResponseData.data.id;
    console.log("Created new droplet with ID:", newDropletId);
    // The created entry carries its documentId (otherwise it is looked up).
    const newDropletDocumentId = await resolveDocumentId(
      "droplets",
      dropletResponseData.data,
    );

    // Old rows can hold null in required fields that were added later with a
    // default (callout color and type, answer isCorrect). Strapi fills in a
    // default only when the field is missing, so drop the null and let it.
    type Json = Record<string, unknown>;
    const dropNulls = (obj: Json, keys: string[]): Json => {
      const result = { ...obj };
      for (const key of keys) {
        if (result[key] == null) delete result[key];
      }
      return result;
    };

    // Helper function to remove ids from blocks while preserving structure
    const cleanBlocks = (blocks: Json[]): Json[] => {
      if (!Array.isArray(blocks)) {
        console.log("Blocks is not an array:", blocks);
        return [];
      }

      console.log(`Cleaning ${blocks.length} blocks`);

      return blocks.map((block, index) => {
        console.log(`Block ${index}:`, block.__component);
        const { id: _id, ...blockWithoutId } = block;

        switch (block.__component) {
          case "droplets.quiz":
            if (block.questions) {
              return {
                ...blockWithoutId,
                questions: (block.questions as Json[]).map((q) => {
                  const { id: _qId, ...questionWithoutId } = q;
                  return {
                    ...questionWithoutId,
                    answerOptions:
                      (q.answerOptions as Json[] | undefined)?.map((a) => {
                        const { id: _aId, ...answerWithoutId } = a;
                        return dropNulls(answerWithoutId, ["isCorrect"]);
                      }) || [],
                  };
                }),
              };
            }
            return blockWithoutId;

          case "droplets.open-ended-quiz":
            if (block.questions) {
              return {
                ...blockWithoutId,
                questions: (block.questions as Json[]).map((q) => {
                  const { id: _qId, ...questionWithoutId } = q;
                  return questionWithoutId;
                }),
              };
            }
            return blockWithoutId;

          case "droplets.callout":
            if (block.content && Array.isArray(block.content)) {
              return {
                ...dropNulls(blockWithoutId, ["color", "type"]),
                content: (block.content as Json[]).map((node) => {
                  const { id: _nodeId, ...nodeWithoutId } = node;
                  if (
                    nodeWithoutId.children &&
                    Array.isArray(nodeWithoutId.children)
                  ) {
                    nodeWithoutId.children = (
                      nodeWithoutId.children as Json[]
                    ).map((child) => {
                      const { id: _childId, ...childWithoutId } = child;
                      return childWithoutId;
                    });
                  }
                  return nodeWithoutId;
                }),
              };
            }
            return dropNulls(blockWithoutId, ["color", "type"]);

          case "droplets.generic":
          case "droplets.expandable":
          case "droplets.video":
          default:
            return blockWithoutId;
        }
      });
    };

    // Duplicate all lessons
    if (originalDroplet.lessons && originalDroplet.lessons.length > 0) {
      console.log(`Duplicating ${originalDroplet.lessons.length} lessons`);

      const sortedLessons = [...originalDroplet.lessons].sort(
        (a, b) => a.orderIndex - b.orderIndex,
      );

      // allSettled, not all: every copy has to finish before a failure can
      // remove the draft, or a copy still in flight would outlive it.
      const results = await Promise.allSettled(
        sortedLessons.map(async (lesson, index) => {
          const lessonTimestamp = Date.now();
          const lessonRandomSuffix = Math.random()
            .toString(36)
            .substring(2, 15);
          const uniqueLessonSlug = `lesson-${lessonTimestamp}-${lessonRandomSuffix}`;

          // Determine which version of blocks to use
          const blocksVersion = lesson.blocksVersion || "v1";
          const isV2 = blocksVersion === "v2";

          console.log(
            `Lesson: ${lesson.name}, blocksVersion: ${blocksVersion}`,
          );

          // Prepare lesson data based on version
          const lessonData: Record<string, unknown> = {
            name: lesson.name,
            slug: uniqueLessonSlug,
            type: lesson.type,
            orderIndex: index,
            blocksVersion: blocksVersion,
            notes: lesson.notes || null,
            droplets: [newDropletDocumentId],
            // Lineage: lets publish match this clone back to the live lesson it
            // came from, so that lesson keeps its id and its students' progress.
            originalLessonId: lesson.id,
          };

          // Add the appropriate blocks field
          if (isV2 && lesson.blocksV2) {
            // For v2 lessons, copy the blocksV2 JSON directly
            lessonData.blocksV2 = lesson.blocksV2;
            console.log(
              `Creating v2 lesson: ${lesson.name} with blocksV2 data`,
            );
          } else {
            // For v1 lessons, clean the blocks array
            const cleanedBlocks = cleanBlocks(lesson.blocks || []);
            lessonData.blocks = cleanedBlocks;
            console.log(
              `Creating v1 lesson: ${lesson.name} with ${cleanedBlocks.length} blocks`,
            );
          }

          const response = await fetch(STRAPI_API_URL + "/api/lessons", {
            method: "POST",
            body: JSON.stringify({ data: lessonData }),
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
              ...STRAPI_RESPONSE_FORMAT_HEADER,
            },
          });

          if (!response.ok) {
            const reason = await readStrapiError(response);
            throw new Error(`Couldn't copy lesson "${lesson.name}": ${reason}`);
          }

          const createdLesson = await response.json();
          console.log(
            `Created lesson ${createdLesson.data.id} (${blocksVersion})`,
          );
        }),
      );

      const failure = results.find(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );
      if (failure) {
        // A draft missing lessons can't be left behind: the next Edit would
        // open it, and publishing it would delete those lessons from the
        // live droplet along with their students' progress.
        const cleanup = await deleteDropletRecord(newDropletId, {
          refuseInReview: false,
          refusePublished: false,
        });
        const reason =
          failure.reason instanceof Error
            ? failure.reason.message
            : String(failure.reason);
        if (cleanup.error) {
          throw new Error(
            `${reason} (The incomplete draft couldn't be removed. Delete it from the draft editor and don't publish it.)`,
          );
        }
        throw new Error(reason);
      }
    }

    revalidateTag(CACHE_TAGS.authors);
    revalidateTag(CACHE_TAGS.droplets);
    revalidateTag(CACHE_TAGS.allEnrollments);
    // The new draft shows up on /my-content for exactly its authors (the
    // original's authors plus the current user); it isn't in any playlist.
    for (const authorId of authorIds) {
      revalidateTag(CACHE_TAGS.userContent(authorId));
    }

    return {
      ok: true,
      error: null,
      data: dropletResponseData.data,
      isExisting: false,
    };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Database Error: Failed to duplicate droplet.",
      data: null,
      isExisting: false,
    };
  }
}

/** The message in a Strapi error response, plus the field it points at when there is one. */
function strapiErrorMessage(
  body: {
    error?: {
      message?: string;
      details?: { errors?: { path?: string[] }[] };
    };
  } | null,
  fallback: string,
): string {
  const message = body?.error?.message;
  if (!message) return fallback;
  const field = body?.error?.details?.errors?.[0]?.path?.[0];
  return field ? `${message} (${field})` : message;
}

const PUBLISH_UNCONFIRMED =
  "Publishing could not be confirmed. Reload to check whether it went through.";

/**
 * Publishes an [EDIT] draft over the live droplet it was cloned from (ODY-800).
 * The role check and one POST live here; the whole publish is one Strapi transaction.
 */
export async function publishDraftToOriginal(
  draftDropletId: number,
  originalDropletId: number,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, slug: null };
  // Who may publish, and that the draft belongs to the original (ODY-810).
  const check = await checkPublishDraft(
    gate.user,
    draftDropletId,
    originalDropletId,
  );
  if (!check.ok) return { ok: false, error: check.error, slug: null };

  let draft: Droplet;
  try {
    // Fresh read for the draft's documentId.
    draft = await getDropletById<Droplet>(
      draftDropletId,
      { fields: ["id"] },
      { fresh: true },
    );
  } catch (err) {
    console.error("publishDraftToOriginal: could not read the draft", err);
    return { ok: false, error: "Draft droplet not found", slug: null };
  }
  // The route is addressed by the server-fetched documentId only.
  if (!draft.documentId) {
    return { ok: false, error: "Draft droplet not found", slug: null };
  }

  const draftDocumentId = encodeURIComponent(draft.documentId);
  // The reviews move onto the live droplet; the check above tied the two ids together.
  const flushCaches = () => {
    revalidatePublishedEdit();
    revalidateTag(CACHE_TAGS.review(draft.id));
    revalidateTag(CACHE_TAGS.review(originalDropletId));
    // The draft's scans and dismissals move to the original too (ODY-922)
    revalidateTag(CACHE_TAGS.overviewScan(draft.id));
    revalidateTag(CACHE_TAGS.overviewScan(originalDropletId));
  };
  try {
    const response = await fetch(
      `${STRAPI_API_URL}/api/droplets/${draftDocumentId}/publish-edit`,
      {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({ originalDropletId }),
      },
    );
    // A gateway error page isn't JSON, so don't let a parse error hide the status
    const body = await response.json().catch(() => null);

    // A 4xx wrote nothing, so only success and server errors flush caches.
    if (response.ok || response.status >= 500) flushCaches();
    if (!response.ok) {
      // A 5xx with no Strapi message (a gateway page) may still have committed.
      const unconfirmed = response.status >= 500 && !body?.error?.message;
      return {
        ok: false,
        error: unconfirmed
          ? PUBLISH_UNCONFIRMED
          : strapiErrorMessage(
              body,
              `Publishing failed (HTTP ${response.status}). Try again.`,
            ),
        slug: null,
      };
    }
    return { ok: true, error: null, slug: body?.data?.slug ?? null };
  } catch (err) {
    // The request may have committed before the connection failed.
    console.error("publishDraftToOriginal failed", err);
    flushCaches();
    return { ok: false, error: PUBLISH_UNCONFIRMED, slug: null };
  }
}

/**
 * Gets the ids of the Droplets the caller has favorited.
 * @returns The caller's favorited Droplet ids.
 */
export async function getFavoritedDropletIds(): Promise<number[]> {
  // Always the caller's own favorites, never a client-supplied user id.
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  const userId = gate.user.id;
  const [user] = await fetchAPI<{ dropletsFavorited?: { id: number }[] }[]>(
    "/authorized-users",
    {
      urlParams: {
        filters: { id: { $eq: userId } },
        fields: ["id"],
        populate: { dropletsFavorited: { fields: ["id"] } },
      },
      next: { tags: [CACHE_TAGS.favorites(userId)], revalidate: 900 },
    },
  );
  return user?.dropletsFavorited?.map((d) => d.id) ?? [];
}

export async function favoriteDroplet(
  dropletId: number,
  favoriteState: boolean,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const authorizedUser = gate.user;
  const droplet = { id: dropletId };
  try {
    // Fetch the latest droplet state to minimize race conditions
    // `droplet` comes from the caller, so address it by numeric id only (the
    // lookup is cached after the first call). A droplet that cannot be found
    // fails like the 404 it replaces.
    let dropletUrl: string;
    try {
      dropletUrl = await strapiEntryUrl(
        "droplets",
        droplet.id,
        "populate=usersFavorited",
      );
    } catch (error) {
      if (error instanceof StrapiEntryNotFoundError) {
        throw new Error("Failed to fetch latest droplet state");
      }
      throw error;
    }
    const latestDropletResponse = await fetch(dropletUrl, {
      headers: {
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    if (!latestDropletResponse.ok) {
      throw new Error("Failed to fetch latest droplet state");
    }

    const latestDroplet = await latestDropletResponse.json();
    const currentFavorites: { id?: number; documentId?: string }[] =
      latestDroplet.data.attributes.usersFavorited?.data || [];

    // Entries to keep favorited. Existing favorites come from the response, so
    // they carry their documentIds; the current user is added as an entity.
    let updatedFavorites: EntryRef[];
    if (favoriteState) {
      // Add user to favorites if not already there
      updatedFavorites = currentFavorites.some(
        (u) => u.id === authorizedUser.id,
      )
        ? currentFavorites
        : [...currentFavorites, authorizedUser];
    } else {
      // Remove user from favorites
      updatedFavorites = currentFavorites.filter(
        (u) => u.id !== authorizedUser.id,
      );
    }

    const response = await fetch(await strapiEntryUrl("droplets", droplet.id), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          usersFavorited: await resolveDocumentIds(
            "authorized-users",
            updatedFavorites,
          ),
        },
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to update favorite status");
    }

    // Per-user only: favorite state is read through getFavoritedDropletIds
    // (explore) and the per-user enrollments favorites preset, so the global
    // droplets cache doesn't need to be flushed for everyone.
    revalidateTag(CACHE_TAGS.favorites(authorizedUser.id));
    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    return { success: true };
  } catch (error) {
    console.error("Error updating favorite status:", error);
    return { success: false, error };
  }
}

export async function updateDropletLearningObjective(
  dropletId: number,
  oldObjective: string,
  newObjective: string,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const check = await checkDropletContentWrite(gate.user, dropletId);
  if (!check.ok) return { success: false, error: check.error };

  try {
    // Fetch current droplet with learning objectives
    const droplet = await getDropletById<Droplet>(dropletId, {
      fields: ["*"],
      populate: {
        learningObjectives: true,
      },
    });

    if (!droplet) {
      throw new Error("Droplet not found");
    }

    // Update the specific objective
    const updatedObjectives =
      droplet.learningObjectives?.map((obj) =>
        obj.objective === oldObjective ? newObjective : obj.objective,
      ) || [];

    // Update the droplet
    const response = await fetch(await strapiEntryUrl("droplets", droplet), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          learningObjectives: updatedObjectives.map((obj) => ({
            objective: obj,
          })),
        },
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to update learning objective");
    }

    revalidateTag(CACHE_TAGS.droplets);
    return { success: true };
  } catch (error) {
    console.error("Error updating learning objective:", error);
    return { success: false, error };
  }
}
