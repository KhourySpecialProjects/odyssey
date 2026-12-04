"use server";
import { Lesson } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import {
  fetchAPI,
  stripHtmlTags,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "../utils";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { LessonSchema } from "../validations/lesson";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { LESSON_BLOCKS_POPULATE } from "@/lib/requests/lesson-populates";
import qs from "qs";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "@/lib/strapi-document-id";
import { isValidId } from "@/lib/auth/valid-id";
import { withAuth } from "@/lib/auth/guards";
import { requireRole } from "@/lib/auth/require-role";
import { CONTENT_CREATING_ROLES } from "@/lib/auth/content-roles";
import { checkLessonRead } from "@/lib/auth/droplet-read";
import {
  checkDropletContentWrite,
  checkLessonWrite,
} from "@/lib/auth/review-freeze";
import { deleteLessonRecord } from "@/lib/requests/lesson-delete";

const NEXT_PUBLIC_STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Gets the desired lesson by its unique slug.
 * @param slug The unique slug of the desired lesson.
 * @param options Strapi query modifiers.
 * @param fresh Skip the data cache. The draft lesson editor must always load
 * the latest saved content: its autosaves skip revalidation, so a cached copy
 * could be stale after a reload and then be autosaved over newer content.
 * @returns The lesson.
 */
export async function getLessonBySlug<T extends Partial<Lesson> = Lesson>(
  slug: string,
  { sort, filters, fields = ["*"] }: StrapiRequestParams = {},
  { fresh = false }: { fresh?: boolean } = {},
): Promise<T> {
  // Lessons of a draft droplet are read only by its authors and reviewers.
  const gate = await requireRole([]);
  if (!gate.ok) return undefined as unknown as T;
  const path = `/lessons`;
  const urlParams = {
    sort,
    filters: { ...filters, slug },
    populate: LESSON_BLOCKS_POPULATE,
    // The read check below needs the id, whatever the caller asked for.
    fields: fields.includes("*") ? fields : [...fields, "id"],
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  // Tagged with `lesson` only: this returns lesson fields + blocks and no
  // droplet data, so droplet-level mutations (ratings, metadata autosave)
  // must not flush every lesson page. Every mutation that changes lesson
  // data revalidates `lesson` (see cache-tags.ts).
  const lesson = await fetchAPI<T[]>(path, {
    urlParams,
    ...(fresh
      ? { cache: "no-store" as const }
      : { next: { tags: [CACHE_TAGS.lesson], revalidate: 900 } }),
  }).then((lessons) => lessons[0]);
  if (!lesson) return lesson;
  const read = await checkLessonRead(gate.user, (lesson as Lesson).id);
  return read.ok ? lesson : (undefined as unknown as T);
}

/**
 * The lesson's latest saved content, never cached. A tab that takes over the
 * edit lock calls this before turning editable, so it never autosaves the
 * copy it loaded earlier over a co-author's newer edits (ODY-811). Needs the
 * same rights as taking the lock.
 */
export async function getLatestLessonContent(lessonId: number) {
  return withAuth([], async (user) => {
    const check = await checkLessonWrite(user, lessonId);
    if (!check.ok)
      return { ok: false as const, error: check.error, data: null };

    try {
      const lessons = await fetchAPI<
        Pick<Lesson, "name" | "blocks" | "blocksV2" | "blocksVersion">[]
      >("/lessons", {
        urlParams: {
          filters: { id: { $eq: lessonId } },
          fields: ["name", "blocksV2", "blocksVersion"],
          populate: LESSON_BLOCKS_POPULATE,
          pagination: { pageSize: 1, page: 1 },
        },
        cache: "no-store",
      });
      const lesson = lessons?.[0];
      if (!lesson) {
        return { ok: false as const, error: "Not Found", data: null };
      }
      return {
        ok: true as const,
        error: null,
        data: {
          name: lesson.name,
          blocks: lesson.blocks ?? [],
          blocksV2: lesson.blocksV2 ?? null,
          blocksVersion: lesson.blocksVersion ?? null,
        },
      };
    } catch (err) {
      console.error(err);
      return {
        ok: false as const,
        error: "Could not load the latest lesson content.",
        data: null,
      };
    }
  });
}

export async function markLessonAsComplete(
  enrollmentId: string,
  completedLessonIds: number[],
  lessonId: number,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return false;
  const authorizedUser = gate.user;
  try {
    // The enrollment must be the caller's own. Read it fresh by id: the
    // client's enrollment id is only a target to check, never trusted.
    const owned = await fetchAPI<{ id: number }[]>("/enrollments", {
      urlParams: {
        filters: {
          $and: [
            /^\d+$/.test(enrollmentId)
              ? { id: { $eq: Number(enrollmentId) } }
              : { documentId: { $eq: enrollmentId } },
            { authorizedUser: { id: { $eq: authorizedUser.id } } },
          ],
        },
        fields: ["id"],
        pagination: { pageSize: 1, page: 1 },
      },
      cache: "no-store",
    });
    if (!owned?.[0]) return false;

    // A missing enrollment or lesson throws StrapiEntryNotFoundError here,
    // which the catch below turns into `false`, like the old 404 did.
    const enrollmentUrl = await strapiEntryUrl("enrollments", enrollmentId);
    const viewedLessons = await resolveDocumentIds("lessons", [
      ...completedLessonIds,
      lessonId,
    ]);

    const response = await fetch(enrollmentUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      cache: "no-store",
      body: JSON.stringify({
        data: {
          viewedLessons,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("Error response:", error);
      throw new Error("Failed to mark lesson as complete");
    }

    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));

    return true;
  } catch (error) {
    console.error("Error marking lesson as complete:", error);
    return false;
  }
}

<<<<<<< HEAD
export async function completeLesson(activityId: number, lessonIds: number[]) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const authorizedUser = gate.user;
  try {
    // The activity must be the caller's own.
    const owned = await fetchAPI<{ id: number }[]>(
      "/authorized-user-activities",
      {
        urlParams: {
          filters: {
            $and: [
              { id: { $eq: activityId } },
              { authorizedUser: { id: { $eq: authorizedUser.id } } },
            ],
          },
          fields: ["id"],
          pagination: { pageSize: 1, page: 1 },
        },
        cache: "no-store",
      },
    );
    if (!owned?.[0]) return { success: false, error: "forbidden" };

    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL +
        `/api/authorized-user-activities/${activityId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            lessons: lessonIds,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to complete lesson");
    }

    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    return { success: true };
  } catch (error) {
    console.error("Error completing lesson:", error);
    return { success: false, error };
  }
}

=======
>>>>>>> origin/develop
export async function deleteLesson(id: number, revalidate: boolean = true) {
  return withAuth([], async (user) => {
    const check = await checkLessonWrite(user, id);
    if (!check.ok) return { ok: false, error: check.error, data: null };
    return deleteLessonRecord(id, revalidate);
  });
}

type UpdateLessonOptions = {
  reload?: boolean;
  regenerateSlug?: boolean;
  skipRevalidation?: boolean;
};

export async function updateLesson(
  id: number,
  data: Partial<z.infer<typeof LessonSchema>>,
  options: UpdateLessonOptions = {
    reload: false,
    regenerateSlug: false,
    skipRevalidation: false,
  },
) {
  return withAuth([], async (user) => {
    const check = await checkLessonWrite(user, id);
    if (!check.ok) return { ok: false, error: check.error, data: null };
    return applyLessonUpdate(id, data, options);
  });
}

async function applyLessonUpdate(
  id: number,
  data: Partial<z.infer<typeof LessonSchema>>,
  options: UpdateLessonOptions,
) {
  try {
    if (data.blocks) {
      data.blocks = data.blocks.map(({ id: _id, ...rest }) => rest);
    }
    const dataToSend: Record<string, unknown> = {
      ...(data.name && { name: stripHtmlTags(data.name) }),
      ...(data.slug && { slug: data.slug }),
      ...(data.blocks && { blocks: data.blocks }),
      ...(data.blocksV2 && { blocksV2: data.blocksV2 }),
      ...(data.blocksVersion && { blocksVersion: data.blocksVersion }),
      ...(data.orderIndex !== undefined && { orderIndex: data.orderIndex }),
    };
    dataToSend.regenerateSlug = options.regenerateSlug;

    const response = await fetch(await strapiEntryUrl("lessons", id), {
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
      const firstError = responseData.error?.details?.errors?.[0];
      const errorPath = firstError?.path?.[0];
      const errorMessage = errorPath
        ? `${responseData.error.message} (${errorPath})`
        : responseData.error?.message ?? "Failed to update lesson.";
      return { ok: false, error: errorMessage, data: null };
    }

    if (!options.skipRevalidation) {
      revalidateTag(CACHE_TAGS.droplets);
      revalidateTag(CACHE_TAGS.lesson);
      revalidateTag(CACHE_TAGS.allEnrollments);
    }

    return { ok: true, error: null, data: responseData.data };
  } catch (err) {
    // Same result as the 404 Strapi used to return for a missing lesson.
    if (err instanceof StrapiEntryNotFoundError) {
      return { ok: false, error: "Not Found", data: null };
    }
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to update droplet.",
      data: null,
    };
  }
}

export async function revalidateLesson() {
  // Only an editor reaches the callers (the lesson blocks in the draft
  // editor), so a visitor can't flush the lesson cache.
  const gate = await requireRole(CONTENT_CREATING_ROLES);
  if (!gate.ok) return;
  revalidateTag(CACHE_TAGS.lesson);
}

const _CreateLessonSchema = LessonSchema.pick({
  name: true,
  dropletId: true,
  orderIndex: true,
}).extend({
  blocksV2: z.any().optional(),
  blocksVersion: z.enum(["v1", "v2"]).optional(),
});

export async function addLesson(formData: z.infer<typeof _CreateLessonSchema>) {
  return withAuth([], async (user) => {
    const check = await checkDropletContentWrite(user, formData.dropletId);
    if (!check.ok) return { ok: false, error: check.error, data: null };
    return applyAddLesson(formData);
  });
}

async function applyAddLesson(formData: z.infer<typeof _CreateLessonSchema>) {
  try {
    const lessonData: Record<string, unknown> = {
      name: formData.name,
      slug: "random", //autogenerated but must be defined
      blocks: [],
      droplets: {
        connect: [await resolveDocumentId("droplets", formData.dropletId)],
      },
      orderIndex: formData.orderIndex,
    };

    // If blocksV2 is provided, add it along with version
    if (formData.blocksV2) {
      lessonData.blocksV2 = formData.blocksV2;
      lessonData.blocksVersion = formData.blocksVersion || "v2";
    }

    const lessonResponse = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/lessons",
      {
        method: "POST",
        body: JSON.stringify({ data: lessonData }),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    const lessonResult = await lessonResponse.json();

    if (!lessonResponse.ok || lessonResult.error) {
      return { ok: false, error: lessonResult.error?.message, data: null };
    }

    revalidateTag(CACHE_TAGS.droplets);
    revalidateTag(CACHE_TAGS.allEnrollments);
    revalidateTag(CACHE_TAGS.lesson);

    return { ok: true, error: null, data: lessonResult.data };
  } catch (err) {
    // Same result as Strapi rejecting a droplet relation that does not exist.
    if (err instanceof StrapiEntryNotFoundError) {
      return { ok: false, error: err.message, data: null };
    }
    console.error(err);
    return { error: "Database Error: Failed to create lesson." };
  }
}

export async function duplicateLessonToDroplet(
  sourceLessonId: number,
  targetDropletId: number,
  newOrderIndex: number,
) {
  return withAuth([], async (user) => {
    // The source is only read, but it is resolved from this argument too.
    if (!isValidId(sourceLessonId)) {
      return { ok: false, error: "forbidden", data: null };
    }
    const check = await checkDropletContentWrite(user, targetDropletId);
    if (!check.ok) return { ok: false, error: check.error, data: null };
    return applyDuplicateLesson(sourceLessonId, targetDropletId, newOrderIndex);
  });
}

// Loose shapes of the Strapi blocks that get cloned. Only `id` and the
// nested `id`s are dropped; everything else is copied through unchanged.
type ClonedChild = { id?: unknown; [key: string]: unknown };
type ClonedNode = {
  id?: unknown;
  children?: ClonedChild[];
  [key: string]: unknown;
};
type ClonedAnswer = { id?: unknown; [key: string]: unknown };
type ClonedQuestion = {
  id?: unknown;
  answerOptions?: ClonedAnswer[];
  [key: string]: unknown;
};
type ClonedBlock = {
  id?: unknown;
  __component?: string;
  questions?: ClonedQuestion[];
  content?: ClonedNode[];
  [key: string]: unknown;
};

async function applyDuplicateLesson(
  sourceLessonId: number,
  targetDropletId: number,
  newOrderIndex: number,
) {
  try {
    // Fetch the source lesson with all its data including blocksV2 and blocksVersion
    const sourceQuery = qs.stringify(
      { populate: LESSON_BLOCKS_POPULATE, fields: ["*"] },
      { encodeValuesOnly: true },
    );
    let sourceLessonUrl: string;
    try {
      sourceLessonUrl = await strapiEntryUrl(
        "lessons",
        sourceLessonId,
        sourceQuery,
      );
    } catch (err) {
      // Same failure as the 404 Strapi used to return for a missing lesson.
      if (err instanceof StrapiEntryNotFoundError) {
        throw new Error("Failed to fetch source lesson");
      }
      throw err;
    }
    const sourceLesson = await fetch(sourceLessonUrl, {
      headers: {
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    if (!sourceLesson.ok) {
      throw new Error("Failed to fetch source lesson");
    }

    const sourceLessonData = await sourceLesson.json();

    if (!sourceLessonData.data) {
      throw new Error("Source lesson not found");
    }

    const lesson = sourceLessonData.data.attributes;

    console.log("Source lesson data:", {
      blocksVersion: lesson.blocksVersion,
      hasBlocksV2: !!lesson.blocksV2,
      hasBlocks: !!lesson.blocks,
      blocksV2Sample: lesson.blocksV2
        ? JSON.stringify(lesson.blocksV2).substring(0, 200)
        : null,
    });

    // Helper function to remove ids from blocks while preserving structure
    const cleanBlocks = (blocks: ClonedBlock[]): ClonedBlock[] => {
      if (!Array.isArray(blocks)) {
        return [];
      }

      return blocks.map((block) => {
        const { id: _id, ...blockWithoutId } = block;

        switch (block.__component) {
          case "droplets.quiz":
            if (block.questions) {
              return {
                ...blockWithoutId,
                questions: block.questions.map((q) => {
                  const { id: _qId, ...questionWithoutId } = q;
                  return {
                    ...questionWithoutId,
                    answerOptions:
                      q.answerOptions?.map((a) => {
                        const { id: _aId, ...answerWithoutId } = a;
                        return answerWithoutId;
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
                questions: block.questions.map((q) => {
                  const { id: _qId, ...questionWithoutId } = q;
                  return questionWithoutId;
                }),
              };
            }
            return blockWithoutId;

          case "droplets.callout":
            if (block.content && Array.isArray(block.content)) {
              return {
                ...blockWithoutId,
                content: block.content.map((node) => {
                  const { id: _nodeId, ...nodeWithoutId } = node;
                  if (
                    nodeWithoutId.children &&
                    Array.isArray(nodeWithoutId.children)
                  ) {
                    nodeWithoutId.children = nodeWithoutId.children.map(
                      (child) => {
                        const { id: _childId, ...childWithoutId } = child;
                        return childWithoutId;
                      },
                    );
                  }
                  return nodeWithoutId;
                }),
              };
            }
            return blockWithoutId;

          case "droplets.generic":
          case "droplets.expandable":
          case "droplets.video":
          default:
            return blockWithoutId;
        }
      });
    };

    // Generate unique slug for the duplicated lesson
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 10);
    const uniqueSlug = `${lesson.slug}-copy-${timestamp}-${randomSuffix}`;

    // Determine which version of blocks to use
    const blocksVersion = lesson.blocksVersion || "v1";
    const isV2 = blocksVersion === "v2";

    // Prepare lesson data based on version
    const lessonData: Record<string, unknown> = {
      name: `${lesson.name} (Copy)`,
      slug: uniqueSlug,
      type: lesson.type,
      orderIndex: newOrderIndex,
      notes: lesson.notes || null,
      blocksVersion: blocksVersion,
      droplets: {
        connect: [await resolveDocumentId("droplets", targetDropletId)],
      },
    };

    // Add the appropriate blocks field
    if (isV2 && lesson.blocksV2) {
      // For v2 lessons, copy the blocksV2 JSON directly
      lessonData.blocksV2 = lesson.blocksV2;
      console.log(
        "Copying v2 blocks, length:",
        JSON.stringify(lesson.blocksV2).length,
      );
    } else if (lesson.blocks) {
      // For v1 lessons, clean the blocks array
      const clonedBlocks = cleanBlocks(lesson.blocks);
      lessonData.blocks = clonedBlocks;
      console.log("Copying v1 blocks, count:", clonedBlocks.length);
    }

    console.log("Lesson data to send:", {
      name: lessonData.name,
      blocksVersion: lessonData.blocksVersion,
      hasBlocksV2: !!lessonData.blocksV2,
      hasBlocks: !!lessonData.blocks,
    });

    const response = await fetch(NEXT_PUBLIC_STRAPI_API_URL + "/api/lessons", {
      method: "POST",
      body: JSON.stringify({ data: lessonData }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    const responseData = await response.json();

    if (!response.ok || responseData.error) {
      console.error("Failed to create lesson:", responseData.error);
      return {
        ok: false,
        error: responseData.error?.message || "Failed to duplicate lesson",
        data: null,
      };
    }

    console.log("Created lesson successfully:", responseData.data.id);

    revalidateTag(CACHE_TAGS.droplets);
    revalidateTag(CACHE_TAGS.allEnrollments);
    revalidateTag(CACHE_TAGS.lesson);

    return {
      ok: true,
      error: null,
      data: responseData.data,
    };
  } catch (err) {
    console.error("Error duplicating lesson:", err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Database Error: Failed to duplicate lesson.",
      data: null,
    };
  }
}
