import "server-only";

/**
 * Server-side enrollment reads and helpers. NOT a "use server" file: nothing
 * here is a public endpoint, so none of it trusts a client. Server Components,
 * other server modules and the guarded actions in `enrollment.ts` call it with
 * ids they already checked (ODY-507). Do no auth here; check before calling.
 */

import { Enrollment } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import qs from "qs";
import {
  fetchAPI,
  flattenAttributes,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "../utils";
import { ENROLLMENT_POPULATES } from "./enrollment-populates";
import { revalidateTag } from "next/cache";
import { Droplet } from "@/types";
import { CACHE_TAGS } from "../cache-tags";
import {
  EntryRef,
  resolveDocumentId,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "../strapi-document-id";

const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Builds the ref passed to the documentId helper: the caller's enrollment id,
 * plus the fetched enrollment's documentId when we have it (skips the lookup).
 */
export function enrollmentRef(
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
export async function putEnrollment(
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
export async function recordVoyageSteps(dropletId: number, userId: number) {
  try {
    const { checkAndCompleteVoyageNode } = await import(
      "./voyage-enrollment-server"
    );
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

/**
 * Gets the rating of the Enrollment with the given ID
 *  @param options Strapi query modifiers.
 * @returns The Enrollment with this ID..
 */
export async function getEnrollByID<T extends Partial<Enrollment> = Enrollment>(
  enrollID: string,
  { sort, filters, populate, fields = ["*"] }: StrapiRequestParams = {},
): Promise<T | undefined> {
  const path = `/enrollments`;
  const urlParams = {
    sort,
    filters: {
      ...filters,
      id: { $eq: enrollID },
    },
    populate,
    fields,
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  try {
    return await fetchAPI<T[]>(path, {
      urlParams,
    }).then((enrollments) => enrollments[0]);
  } catch (error) {
    console.error("Error getting Enrollment from ID:", error);
    return Promise.reject(new Error("Try again"));
  }
}

/**
 * Calculates the average rating of a given Droplet from all its enrollments.
 * @param droplet The Droplet to calculate the average rating for
 * @returns The average rating or 0 if no ratings exist
 */
export async function calculateDropletAverageRating(
  droplet: Droplet,
): Promise<number> {
  const path = `/enrollments`;

  let page = 1;
  const pageSize = 250;
  let allEnrollments: Enrollment[] = [];

  try {
    while (true) {
      const urlParams = {
        filters: {
          droplet: { id: { $eq: droplet.id } },
          rating: { $notNull: true },
        },
        fields: ["rating"],
        pagination: {
          page,
          pageSize,
        },
      };

      const enrollmentsPage = await fetchAPI<Enrollment[]>(path, {
        urlParams,
      });

      if (!enrollmentsPage || enrollmentsPage.length === 0) {
        break;
      }

      allEnrollments = allEnrollments.concat(enrollmentsPage);

      // if fewer results than pageSize, this was the last page
      if (enrollmentsPage.length < pageSize) {
        break;
      }

      page++;
    }

    // If fewer than 5 ratings, return 0
    if (allEnrollments.length < 5) {
      return 0;
    }

    const totalRating = allEnrollments.reduce(
      (sum, enrollment) => sum + (enrollment.rating || 0),
      0,
    );

    return totalRating / allEnrollments.length;
  } catch (error) {
    console.error("Error calculating droplet average rating:", error);
    throw new Error("Error getting droplet average rating");
  }
}

//Gets just one enrollment but also returns the response metadata to get pagination data
export async function fetchEnrollmentMetadata({
  sort,
  filters,
  pagination = { pageSize: 1, page: 1 },
  populate,
  fields = ["id"],
}: StrapiRequestParams = {}): Promise<{
  data: Enrollment[];
  meta: {
    pagination: {
      page: number;
      pageCount: number;
      pageSize: number;
      total: number;
    };
  };
}> {
  const path = `/enrollments`;
  const urlParams = {
    sort,
    filters,
    populate,
    fields,
    pagination,
  };

  try {
    const response = await fetchAPI<{
      data: Enrollment[];
      meta: {
        pagination: {
          page: number;
          pageCount: number;
          pageSize: number;
          total: number;
        };
      };
    }>(path, {
      urlParams,
      cache: "no-store",
      flattenResponse: false,
    });

    return response;
  } catch (error) {
    console.error("Error fetching enrollment metadata:", error);
    return Promise.reject(new Error("Error getting enrollment metadata"));
  }
}

export async function createEnrollmentDirect(
  authorizedUserId: number,
  dropletId: number,
) {
  try {
    // Strapi v5 relation writes take documentIds.
    let relations: { authorizedUser: string; droplet: string };
    try {
      relations = {
        authorizedUser: await resolveDocumentId(
          "authorized-users",
          authorizedUserId,
        ),
        droplet: await resolveDocumentId("droplets", dropletId),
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
        data: {
          ...relations,
          viewedLessons: [],
        },
      }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });
    const data = await response.json();

    if (!response.ok || (response.ok && data.error)) {
      const errorPath =
        data?.error?.details?.errors?.[0]?.path?.[0] || "Unknown";
      const errorMessage = `${data?.error?.message} (${errorPath})`;
      return { ok: false, error: errorMessage, data: null };
    }

    revalidateTag(CACHE_TAGS.enrollments(authorizedUserId));
    return { ok: true, data: data.data };
  } catch (err) {
    console.error("Error in createEnrollmentDirect:", err);
    return { error: "Database Error: Failed to enroll directly." };
  }
}
