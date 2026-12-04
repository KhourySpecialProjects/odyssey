"use server";

import { Lesson } from "@/types";
import {
  fetchAPI,
  isAuthorizedUserAdmin,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "../utils";

import { requireRole } from "@/lib/auth/require-role";
import { ENROLLMENT_POPULATES } from "./enrollment-populates";
import { hasDroplet } from "../enrollment-completion";
import { assertOwner } from "@/lib/auth/guards";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user";
import { revalidateTag } from "next/cache";
import { updateDropletAverageRating } from "@/lib/requests/droplet";
import { Droplet } from "@/types";
import {
  calculateDropletAverageRating,
  enrollmentRef,
  getEnrollByID,
  getEnrollmentsByAuthorizedUser,
  getEnrollmentByUserAndDroplet,
  putEnrollment,
  recordVoyageSteps,
} from "./enrollment-server";
import { DropletEnrollmentSchema } from "../validations/enrollment";
import { z } from "zod";
import { CACHE_TAGS } from "../cache-tags";
import { enrollmentNeedsCompletionBackfill } from "../enrollment-completion";
import {
  EntryRef,
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "../strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";
import { clearReminderOnProgress } from "@/lib/reminders";
import { recordStreakDay } from "@/lib/streak-days";

const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

<<<<<<< HEAD
=======
/**
 * Builds the ref passed to the documentId helper: the caller's enrollment id,
 * plus the fetched enrollment's documentId when we have it (skips the lookup).
 */
function enrollmentRef(
  enrollmentId: string,
  fetched?: { documentId?: string } | null,
): EntryRef {
  return { id: enrollmentId, documentId: fetched?.documentId };
}

/**
 * PUTs `data` to an enrollment and returns the flattened enrollment from the
 * response; `responseQuery` (fields/populate) shapes what comes back.
 * `enrollment` is the enrollment id, or a ref carrying its documentId.
 */
async function putEnrollment(
  enrollment: EntryRef,
  data: Record<string, unknown>,
  responseQuery?: Record<string, unknown>,
): Promise<Partial<Enrollment>> {
  const query = responseQuery
    ? qs.stringify(responseQuery, { encodeValuesOnly: true })
    : undefined;
  const response = await fetch(
    await strapiEntryUrl("enrollments", enrollment, query),
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({ data }),
    },
  );
  if (!response.ok) {
    throw new Error(`Failed to update enrollment: ${response.status}`);
  }
  const json = await response.json();
  return flattenAttributes(json.data) as Partial<Enrollment>;
}

/**
 * Records the voyage steps this complete droplet finishes for the user: its
 * droplet nodes, and playlist nodes whose droplets are now all complete
 * (ODY-675). Safe to repeat, since steps already recorded are skipped. Errors
 * are logged, never thrown, so the caller's own write still succeeds.
 */
async function recordVoyageSteps(dropletId: number, userId: number) {
  try {
    const { checkAndCompleteVoyageNode } = await import("./voyage-enrollment");
    await checkAndCompleteVoyageNode(dropletId, userId);
  } catch (err) {
    console.error("Voyage node completion failed:", err);
  }
}

/**
 * Gets the first 25 enrollments matching the specified criteria, unless overridden by `options`.
 * @param options Strapi query modifiers.
 * @returns The matching Droplets.
 */
export async function getEnrollmentsByAuthorizedUser(
  authorizedUserId: number,
  {
    sort,
    filters,
    pagination = { pageSize: 250, page: 1 },
    populate = ENROLLMENT_POPULATES.minimal,
    fields = [
      "id",
      "rating",
      "isComplete",
      "isFirstTime",
      "isArchived",
      "completionDate",
    ],
  }: StrapiRequestParams = {},
): Promise<Enrollment[]> {
  const path = `/enrollments`;
  const urlParams = {
    sort,
    filters: {
      $and: [
        filters,
        { authorizedUser: { id: { $eq: authorizedUserId } } },
        { droplet: { id: { $notNull: true } } },
      ],
    },
    populate,
    fields,
    pagination,
  };
  return await fetchAPI<Enrollment[]>(path, {
    urlParams,
    next: {
      tags: [
        CACHE_TAGS.enrollments(authorizedUserId),
        CACHE_TAGS.allEnrollments,
      ],
      revalidate: 900,
    },
  });
}

/**
 * Fetches enrollments for multiple members filtered to specific droplets in a
 * single paginated Strapi query. Replaces N per-member calls with 1 batched call.
 */
export async function getEnrollmentsForGroupMembers(
  memberIds: number[],
  groupDropletIds: number[],
  {
    populate = {
      droplet: {
        populate: { lessons: { fields: ["id", "name", "slug"] } },
        fields: ["id"],
      },
      viewedLessons: { fields: ["id", "name", "slug"] },
      authorizedUser: { fields: ["id"] },
    },
    fields = ["id", "isComplete", "completionDate"],
  }: { populate?: Record<string, unknown>; fields?: string[] } = {},
): Promise<Enrollment[]> {
  const path = `/enrollments`;
  const pageSize = 250;
  let page = 1;
  let allEnrollments: Enrollment[] = [];

  while (true) {
    const urlParams = {
      filters: {
        $and: [
          { authorizedUser: { id: { $in: memberIds } } },
          { droplet: { id: { $in: groupDropletIds } } },
        ],
      },
      populate,
      fields,
      pagination: { page, pageSize },
    };

    const enrollmentsPage = await fetchAPI<Enrollment[]>(path, {
      urlParams,
      next: {
        tags: [
          ...memberIds.map((id) => CACHE_TAGS.enrollments(id)),
          CACHE_TAGS.allEnrollments,
        ],
        revalidate: 900,
      },
    });

    if (!enrollmentsPage || enrollmentsPage.length === 0) break;

    allEnrollments = allEnrollments.concat(enrollmentsPage);

    if (enrollmentsPage.length < pageSize) break;
    page++;
  }

  return allEnrollments;
}

/**
 * Determines if the given authorized user is enrolled in the given Droplet.
 * @param authorizedUserId The unique ID of the authorized user.
 * @param dropletId The unique ID of the Droplet.
 * @param options Strapi query modifiers.
 * @returns `true` if the authorized user is already enrolled in the Droplet, else `false`.
 */
/**
 * Fetches a single enrollment for a specific user and droplet.
 * Returns null if no enrollment exists.
 */
export async function getEnrollmentByUserAndDroplet(
  authorizedUserId: number,
  dropletId: number,
): Promise<Enrollment | null> {
  return fetchAPI<Enrollment[]>("/enrollments", {
    urlParams: {
      filters: {
        $and: [
          { authorizedUser: { id: { $eq: authorizedUserId } } },
          { droplet: { id: { $eq: dropletId } } },
        ],
      },
      fields: ["id", "isComplete", "isArchived"],
      populate: { viewedLessons: { fields: ["id"] } },
      pagination: { pageSize: 1, page: 1 },
    },
  }).then((enrollments) => enrollments[0] || null);
}

>>>>>>> origin/develop
export async function changeEnrollmentRating(
  newRating: number,
  enrollmentID: string,
) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) return { success: false, error: gate.error };
    const authorizedUser = gate.user;

    const enrollment = await getEnrollByID(enrollmentID, {
      populate: {
        authorizedUser: { fields: ["id"] },
        droplet: { fields: ["id"] },
      },
      fields: ["id"],
    });

    // Own enrollment only, and no admin bypass: nobody records progress for
    // someone else (ODY-507).
    const owner = assertOwner(enrollment?.authorizedUser?.id, gate.user, {
      bypassRoles: [],
    });
    if (!enrollment) throw new Error("Enrollment not found for this user");
    if (!owner.ok) return { success: false, error: owner.error };

    // Rating only saves the rating (ODY-629). Completion and its voyage steps
    // stay with the lesson-save path (updateViewedLessons).
    await putEnrollment(enrollmentRef(enrollmentID, enrollment), {
      rating: newRating,
    });

    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));

    // Recompute the droplet's average here so clients can't choose the value.
    // Enrollments of unpublished/deleted droplets have no droplet. A failure
    // must not turn the saved rating into an error.
    if (enrollment.droplet) {
      try {
        const average = await calculateDropletAverageRating(enrollment.droplet);
        await updateDropletAverageRating(average, enrollment.droplet.id);
      } catch (averageError) {
        console.error(
          "Error updating droplet average rating after rating:",
          averageError,
        );
      }
    }

    return { success: true };
  } catch (error) {
    console.error("Error in changeEnrollmentRating:", error);
    return { success: false, error: "Failed to rate enrollment" };
  }
}

export async function updateEnrollmentFirstTime(enrollmentId: string) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) throw new Error(gate.error);
    const authorizedUser = gate.user;

    // Load the enrollment and make sure it is the caller's own.
    const enrollment = await getEnrollByID(enrollmentId, {
      populate: { authorizedUser: { fields: ["id"] } },
      fields: ["id"],
    });
    // Own enrollment only, and no admin bypass: nobody records progress for
    // someone else (ODY-507).
    const owner = assertOwner(enrollment?.authorizedUser?.id, gate.user, {
      bypassRoles: [],
    });
    if (!enrollment) throw new Error("Enrollment not found for this user");
    if (!owner.ok) throw new Error(owner.error);

    let url: string;
    try {
      url = await strapiEntryUrl(
        "enrollments",
        enrollmentRef(enrollmentId, enrollment),
      );
    } catch (err) {
      // Same failure as the 404 Strapi used to return for a missing enrollment.
      if (err instanceof StrapiEntryNotFoundError) {
        throw new Error("Failed to update enrollment");
      }
      throw err;
    }
    const response = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          isFirstTime: false,
        },
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to update enrollment");
    }

    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    return await response.json();
  } catch (error) {
    console.error("Error updating enrollment:", error);
    throw error;
  }
}

export async function createEnrollmentFromEmail(formData: unknown) {
  try {
    // The enrollment is always the session user's: no email or user id from
    // the client, and only the schema's fields are copied into the record.
    const gate = await requireRole([]);
    if (!gate.ok) return { ok: false, error: gate.error, data: null };
    const parsed = DropletEnrollmentSchema.strict().safeParse(formData);
    if (!parsed.success) {
      return { ok: false, error: "Invalid enrollment", data: null };
    }
    const authorizedUser = gate.user;
    const existing = await getEnrollmentByUserAndDroplet(
      authorizedUser.id,
      parsed.data.droplet,
    );

    if (!existing) {
      // Strapi v5 relation writes take documentIds.
      let relations: {
        droplet: string;
        viewedLessons: string[];
        authorizedUser: string;
      };
      try {
        relations = {
          droplet: await resolveDocumentId("droplets", parsed.data.droplet),
          viewedLessons: await resolveDocumentIds(
            "lessons",
            parsed.data.viewedLessons,
          ),
          authorizedUser: await resolveDocumentId("authorized-users", {
            id: authorizedUser.id,
            documentId: authorizedUser.documentId,
          }),
        };
      } catch (err) {
        // Same result as Strapi rejecting a relation that does not exist.
        if (err instanceof StrapiEntryNotFoundError) {
          return { ok: false, error: err.message, data: null };
        }
        throw err;
      }

      const response = await fetch(STRAPI_API_URL + "/api/enrollments", {
        method: "POST",
        body: JSON.stringify({
          data: relations,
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

      revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    }
  } catch (err) {
    console.error(err);
    return { error: "Database Error: Failed to enroll." };
  }
}

export async function deleteEnrollment(
  formData: z.infer<typeof DropletEnrollmentSchema>,
) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) return { ok: false, error: gate.error, data: null };
    const authorizedUser = gate.user;
    const parsed = DropletEnrollmentSchema.pick({ droplet: true }).safeParse(
      formData,
    );
    if (!parsed.success) {
      return { ok: false, error: "Invalid enrollment", data: null };
    }
    // Looked up by the session user, so it is always the caller's own.
    const enrollment = await getEnrollmentByUserAndDroplet(
      authorizedUser.id,
      parsed.data.droplet,
    );

    if (enrollment) {
      // A missing enrollment throws StrapiEntryNotFoundError, which the catch
      // below handles like the old 404 (whose body parsing also threw).
      const response = await fetch(
        await strapiEntryUrl("enrollments", enrollment),
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
        },
      );
      const body = await readJsonOrNull(response);

      if (!response.ok || body?.error) {
        const errorPath = body.error.details.errors[0].path[0];
        const errorMessage = `${body.error.message} (${errorPath})`;
        return { ok: false, error: errorMessage, data: null };
      }

      revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    }
  } catch (err) {
    console.error(err);
    return { error: "Database Error: Failed to unenroll." };
  }
}

export async function createEnrollment(
  droplet: Pick<Droplet, "id">,
  viewedLessons: Lesson[],
) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) return { ok: false, error: gate.error, data: null };
    const authorizedUser = gate.user;
    const existing = await getEnrollmentByUserAndDroplet(
      authorizedUser.id,
      droplet.id,
    );

    if (!existing) {
      // Strapi v5 relation writes take documentIds. `droplet` and
      // `viewedLessons` come from the caller, so pass only their numeric ids
      // (the same id the duplicate check above used) and never a
      // client-supplied documentId.
      let relations: {
        authorizedUser: string;
        droplet: string;
        viewedLessons: string[];
      };
      try {
        relations = {
          authorizedUser: await resolveDocumentId("authorized-users", {
            id: authorizedUser.id,
            documentId: authorizedUser.documentId,
          }),
          droplet: await resolveDocumentId("droplets", droplet.id),
          viewedLessons: await resolveDocumentIds(
            "lessons",
            viewedLessons.map((lesson) => lesson.id),
          ),
        };
      } catch (err) {
        // Same result as Strapi rejecting a relation that does not exist.
        if (err instanceof StrapiEntryNotFoundError) {
          return { ok: false, error: err.message, data: null };
        }
        throw err;
      }

      const response = await fetch(STRAPI_API_URL + "/api/enrollments", {
        method: "POST",
        body: JSON.stringify({
          data: relations,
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
      revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
      return { ok: true, error: null, data: data.data };
    }
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { error: "Database Error: Failed to enroll." };
  }
}

// create function to update viewed lessons and mark as isComplete if all lessons are viewed
export async function updateViewedLessons(
  enrollmentId: string,
  lessonId: number,
  allDropletLessonIds: number[],
) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) return { success: false, error: gate.error };

    const [authorizedUser, enrollment] = await Promise.all([
      // timeZone dates the streak day (ODY-918)
      getAuthorizedUserByEmail(gate.user.email, {
        fields: ["id", "email", "timeZone"],
      }),
      getEnrollByID(enrollmentId, {
        populate: {
          viewedLessons: { fields: ["id"] },
          droplet: {
            fields: ["id"],
            populate: { lessons: { fields: ["id"] } },
          },
          authorizedUser: { fields: ["id"] },
        },
        fields: ["id", "isComplete", "completionDate"],
      }),
    ]);

    // Own enrollment only, and no admin bypass: nobody records progress for
    // someone else (ODY-507).
    const owner = assertOwner(enrollment?.authorizedUser?.id, gate.user, {
      bypassRoles: [],
    });
    if (!enrollment) throw new Error("Enrollment not found for this user");
    if (!owner.ok) return { success: false, error: owner.error };

    const viewedIds = enrollment.viewedLessons?.map((l: Lesson) => l.id) || [];
    const alreadyViewed = viewedIds.includes(lessonId);

    const dropletId = enrollment.droplet?.id;

    let finalViewedIds = viewedIds;
    let isComplete: boolean | undefined = enrollment.isComplete;
    let completionDate: Date | undefined = enrollment.completionDate;

    if (!alreadyViewed) {
      // `connect` adds this one lesson on the Strapi side. Rewriting the whole
      // list (read, append, PUT) let two overlapping saves - e.g. "Next"
      // clicked twice while the first save is still running - drop a lesson.
      // The response returns the list as stored after the write, so completion
      // below is judged on what Strapi actually holds.
      const lessonDocumentId = await resolveDocumentId("lessons", {
        id: lessonId,
        documentId: enrollment.droplet?.lessons?.find(
          (l: Lesson) => l.id === lessonId,
        )?.documentId,
      });
      const updated = await putEnrollment(
        enrollmentRef(enrollmentId, enrollment),
        // A first view is the learner's progress; a re-view writes nothing.
        {
          viewedLessons: { connect: [lessonDocumentId] },
          lastProgressDate: new Date(),
        },
        {
          fields: ["isComplete", "completionDate"],
          populate: { viewedLessons: { fields: ["id"] } },
        },
      );
      finalViewedIds = updated.viewedLessons?.map((l: Lesson) => l.id) ?? [
        ...viewedIds,
        lessonId,
      ];
      isComplete = updated.isComplete;
      completionDate = updated.completionDate;

      // Streak (ODY-918) and reminder clear (ODY-932) never throw, so the lesson always saves
      await Promise.all([
        recordStreakDay(
          { id: authorizedUser.id, timeZone: authorizedUser.timeZone },
          lessonId,
        ),
        dropletId != null &&
          clearReminderOnProgress({ id: authorizedUser.id }, dropletId),
      ]);
    }

    // The droplet's own lesson list is authoritative; the caller's copy is only
    // a fallback in case the relation didn't come back.
    const dropletLessonIds =
      enrollment.droplet?.lessons?.map((l: Lesson) => l.id) ??
      allDropletLessonIds;
    const isNowComplete =
      dropletLessonIds.length > 0 &&
      dropletLessonIds.every((id) => finalViewedIds.includes(id));

    // Completion is recorded here rather than during page render
    // (revalidateTag throws during render). Also backfills enrollments that
    // were marked complete before completionDate was tracked.
    const needsCompletionUpdate =
      isNowComplete && (!isComplete || !completionDate);

    if (needsCompletionUpdate) {
      await putEnrollment(enrollmentRef(enrollmentId, enrollment), {
        isComplete: true,
        ...(completionDate ? {} : { completionDate: new Date() }),
      });
    }

    if (!alreadyViewed || needsCompletionUpdate) {
      revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    }

    // When the droplet is newly completed, check if it belongs to a voyage node
    // and auto-complete that node. Fire-and-forget: do not block the response.
    if (isNowComplete && !enrollment.isComplete && dropletId) {
      import("./voyage-enrollment-server")
        .then(({ checkAndCompleteVoyageNode }) =>
          checkAndCompleteVoyageNode(dropletId, authorizedUser.id),
        )
        .catch((err) => {
          console.error("Voyage node completion failed (non-blocking):", err);
        });
    }

    return { success: true, alreadyViewed };
  } catch (error) {
    console.error("Error updating viewed lessons:", error);
    return { success: false, error: "Failed to update viewed lessons" };
  }
}

/**
 * Fills in isComplete/completionDate for an enrollment that should already
 * have them: every lesson viewed but no completion date, or marked complete
 * (e.g. by rating) without a date. Pages used to do this during render; they
 * now render <CompletionBackfill> for these rare legacy records instead.
 */
export async function recordMissingCompletion(enrollmentId: string) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) return { success: false, updated: false, error: gate.error };
    const authorizedUser = gate.user;

    const enrollment = await getEnrollByID(enrollmentId, {
      populate: {
        viewedLessons: { fields: ["id"] },
        droplet: {
          fields: ["id"],
          populate: { lessons: { fields: ["id"] } },
        },
        authorizedUser: { fields: ["id"] },
      },
      fields: ["id", "isComplete", "completionDate"],
    });

    // Own enrollment only, and no admin bypass: nobody records progress for
    // someone else (ODY-507).
    const owner = assertOwner(enrollment?.authorizedUser?.id, gate.user, {
      bypassRoles: [],
    });
    if (!enrollment) throw new Error("Enrollment not found for this user");
    if (!owner.ok) return { success: false, updated: false };

    if (!enrollmentNeedsCompletionBackfill(enrollment)) {
      return { success: true, updated: false };
    }

    await putEnrollment(enrollmentRef(enrollmentId, enrollment), {
      isComplete: true,
      completionDate: enrollment.completionDate ?? new Date(),
    });
    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    if (enrollment.droplet?.id) {
      await recordVoyageSteps(enrollment.droplet.id, authorizedUser.id);
    }
    return { success: true, updated: true };
  } catch (error) {
    console.error("Error recording missing completion:", error);
    return { success: false, updated: false };
  }
}

// Function to update completion date of enrollment
export async function updateCompletionDate(enrollmentID: string) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) return { success: false, error: gate.error };
    const authorizedUser = gate.user;

    // Load the enrollment and make sure it is the caller's own.
    const enrollment = await getEnrollByID(enrollmentID, {
      populate: { authorizedUser: { fields: ["id"] } },
      fields: ["id"],
    });
    // Own enrollment only, and no admin bypass: nobody records progress for
    // someone else (ODY-507).
    const owner = assertOwner(enrollment?.authorizedUser?.id, gate.user, {
      bypassRoles: [],
    });
    if (!enrollment) throw new Error("Enrollment not found for this user");
    if (!owner.ok) return { success: false, error: owner.error };

    // A missing enrollment throws StrapiEntryNotFoundError, which the catch
    // below turns into the same failure result the old 404 produced.
    const response = await fetch(
      await strapiEntryUrl(
        "enrollments",
        enrollmentRef(enrollmentID, enrollment),
      ),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            isComplete: true,
            completionDate: new Date(),
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to update completion date");
    }

    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    return { success: true };
  } catch (error) {
    console.error("Error in adding completion date: ", error);
    return { success: false, error: "Failed to add completion date" };
  }
}

/**
 * The droplets `userId` has finished, for a profile page. A fixed query: the
 * client picks no filters, populate or fields. Same visibility rule as the
 * profile page: the caller's own data, a public profile, or an admin role.
 * Anyone else (and a signed-out caller) gets null and nothing is read.
 */
export async function getCompletedDropletsForUser(
  userId: number,
): Promise<Droplet[] | null> {
  const gate = await requireRole([]);
  if (!gate.ok) return null;
  if (!Number.isInteger(userId)) return null;
  try {
    if (userId !== gate.user.id && !isAuthorizedUserAdmin(gate.user.roles)) {
      const target = await fetchAPI<{ isPublic?: boolean }[]>(
        "/authorized-users",
        {
          urlParams: {
            filters: { id: { $eq: userId } },
            fields: ["isPublic"],
            pagination: { pageSize: 1, page: 1 },
          },
          cache: "no-store",
        },
      );
      if (!target?.[0]?.isPublic) return null;
    }
    const enrollments = await getEnrollmentsByAuthorizedUser(userId, {
      populate: ENROLLMENT_POPULATES.withLessonIds,
    });
    return enrollments
      .filter(hasDroplet)
      .filter((e) => e.viewedLessons.length === e.droplet.lessons?.length)
      .map((e) => e.droplet);
  } catch (error) {
    console.error("Error in getCompletedDropletsForUser:", error);
    return null;
  }
}
