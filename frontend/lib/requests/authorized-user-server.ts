import "server-only";
import {
  fetchAPI,
  flattenAttributes,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "@/lib/utils";
import { AuthorizedUser } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import qs from "qs";
import { CACHE_TAGS } from "../cache-tags";
import { USER_POPULATES } from "./user-populates";

// Server-only reads of the authorized-user directory (ODY-509). This is not a
// "use server" file, so none of these is a public endpoint: only Server
// Components, route handlers and other server code can import them. Callers
// that act for a browser must gate first (`requireRole`) or be a page the
// layout already protects.

const NEXT_PUBLIC_STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/** The fields a public creator page may show (never an email or account state). */
export type PublicCreator = Pick<
  AuthorizedUser,
  | "id"
  | "firstName"
  | "lastName"
  | "bio"
  | "profilePhoto"
  | "linkedin"
  | "github"
  | "website"
>;

/**
 * Gets the desired authorized user by its unique email.
 * @param email The unique email of the desired authorized user.
 * @param options Strapi query modifiers.
 * @param cacheTag Tag(s) for the read. The per-user `CACHE_TAGS.user(email)`
 *   tag is always added, so revalidating it refreshes every cached read of
 *   this user's own record without flushing other users.
 * @returns The authorized user.
 */
export async function getAuthorizedUserByEmail<
  T extends Partial<AuthorizedUser> = AuthorizedUser,
>(
  email: string,
  {
    sort,
    filters,
    populate = USER_POPULATES.minimal.populate,
    fields = [...USER_POPULATES.minimal.fields],
  }: StrapiRequestParams = {},
  cacheTag: string | string[] = CACHE_TAGS.users,
): Promise<T> {
  const path = `/authorized-users`;
  const urlParams = {
    sort,
    filters: {
      ...filters,
      email: { $eqi: email },
    },
    populate,
    fields,
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  const tags = [
    ...(Array.isArray(cacheTag) ? cacheTag : [cacheTag]),
    CACHE_TAGS.user(email),
  ];

  return await fetchAPI<T[]>(path, {
    urlParams,
    next: { tags, revalidate: 900 },
  }).then((authorizedUsers) => authorizedUsers[0]);
}

/**
 * Batch-fetches authorized users whose email is in the given list.
 * Returns only `id` and `email` — designed for membership resolution, not
 * full profile loads.
 */
export async function getAuthorizedUsersByEmails(
  emails: string[],
): Promise<Array<{ id: number; email: string }>> {
  if (emails.length === 0) return [];

  const path = `/authorized-users`;
  const PAGE_SIZE = 100;

  // Chunk emails to stay within Strapi's maxLimit, then fetch all chunks in parallel
  const chunks: string[][] = [];
  for (let i = 0; i < emails.length; i += PAGE_SIZE) {
    chunks.push(emails.slice(i, i + PAGE_SIZE));
  }

  const results = await Promise.all(
    chunks.map((chunk) =>
      fetchAPI<Array<{ id: number; email: string }>>(path, {
        urlParams: {
          filters: { email: { $in: chunk } },
          fields: ["id", "email"],
          pagination: { pageSize: PAGE_SIZE, page: 1 },
        },
        next: { tags: [CACHE_TAGS.users], revalidate: 900 },
      }),
    ),
  );

  return results.flat();
}

export async function fetchAuthorizedUsers(): Promise<AuthorizedUser[]> {
  try {
    let page = 1;
    const pageSize = 250;
    let allUsers: AuthorizedUser[] = [];

    while (true) {
      const query = qs.stringify({
        // Creation order (id stops tracking it on Strapi v5); id only breaks ties so pages stay stable.
        sort: ["createdAt", "id"],
        fields: [
          "id",
          "email",
          "isEnabled",
          "firstName",
          "lastName",
          "bio",
          "profilePhoto",
          "linkedin",
          "github",
          "website",
        ],
        populate: {
          roles: { fields: ["title"] },
        },
        pagination: {
          page,
          pageSize,
        },
      });

      const response = await fetch(
        `${NEXT_PUBLIC_STRAPI_API_URL}/api/authorized-users?${query}`,
        {
          headers: {
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          next: { tags: [CACHE_TAGS.users], revalidate: 900 },
        },
      );
      const data = await response.json();

      const users = flattenAttributes(data.data);
      allUsers = allUsers.concat(users);

      // If we got fewer than pageSize, we reached the end
      if (users.length < pageSize) break;

      page++; // fetch next page
    }

    // Deduplicate by id in case of overlapping pages
    const seen = new Set<number>();
    allUsers = allUsers.filter((user) => {
      if (seen.has(user.id)) return false;
      seen.add(user.id);
      return true;
    });

    return allUsers;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch authorized users data.");
  }
}

/**
 * Counts authorized users, optionally only those created before `createdBefore`.
 * A fixed server-side query for the admin dashboard (ODY-509): callers can no
 * longer choose filters, populate or fields.
 */
export async function countAuthorizedUsers(
  createdBefore?: string,
): Promise<number> {
  const response = await fetchAPI<{
    meta?: { pagination?: { total?: number } };
  }>("/authorized-users", {
    urlParams: {
      filters: createdBefore ? { createdAt: { $lt: createdBefore } } : {},
      fields: ["id"],
      pagination: { pageSize: 1, page: 1 },
    },
    next: { tags: [CACHE_TAGS.users], revalidate: 900 },
    flattenResponse: false,
  });
  return response?.meta?.pagination?.total ?? 0;
}

export async function fetchContentCreators(): Promise<PublicCreator[]> {
  try {
    const query = qs.stringify({
      sort: ["lastName"],
      filters: {
        roles: {
          title: {
            $eq: "Content Creator",
          },
        },
      },
      fields: [
        "id",
        "firstName",
        "lastName",
        "bio",
        "profilePhoto",
        "linkedin",
        "github",
        "website",
      ],
      pagination: {
        pageSize: 100,
        page: 1,
      },
    });
    // `authors` is swept by every role change (updateUserInfo,
    // approveCreationRequest, deleteAuthorizedUser); the time-based revalidate
    // covers edits made in the Strapi admin. Explicit caching keeps this in
    // the Next data cache even though /contributors is force-dynamic.
    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/authorized-users?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: { tags: [CACHE_TAGS.authors], revalidate: 3600 },
      },
    );
    const data = await response.json();
    return flattenAttributes(data.data);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch content creators.");
  }
}
const WEBSITE_CREATOR_ORDER = [
  "sella.j@northeastern.edu",
  "palazzi.r@northeastern.edu",
  "palmer.gi@northeastern.edu",
  "houser.ch@northeastern.edu",
  "j.almanzar@northeastern.edu",
  "d.saadat@northeastern.edu",
  "chapman.w@northeastern.edu",
  "singh.simran@northeastern.edu",
  "landerosgonzalez.r@northeastern.edu",
  "yoon.ash@northeastern.edu",
  "nafiu.a@northeastern.edu",
];

export async function fetchWebsiteCreators(): Promise<PublicCreator[]> {
  try {
    const query = qs.stringify({
      filters: {
        email: {
          $in: WEBSITE_CREATOR_ORDER,
        },
      },
      fields: [
        "id",
        "email", // sort key only; stripped before returning
        "firstName",
        "lastName",
        "bio",
        "profilePhoto",
        "linkedin",
        "github",
        "website",
      ],
      pagination: {
        pageSize: 50,
        page: 1,
      },
    });

    // Same caching as fetchContentCreators.
    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/authorized-users?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: { tags: [CACHE_TAGS.authors], revalidate: 3600 },
      },
    );

    const data = await response.json();
    const creators: AuthorizedUser[] = flattenAttributes(data.data);

    // Sort by the custom order array
    creators.sort((a, b) => {
      const indexA = WEBSITE_CREATOR_ORDER.indexOf(a.email);
      const indexB = WEBSITE_CREATOR_ORDER.indexOf(b.email);

      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });

    // Never hand an email to a public page.
    return creators.map(({ email: _email, ...publicFields }) => publicFields);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch website creators.");
  }
}

export async function fetchIsAuthorizedUser(email: string) {
  try {
    const query = qs.stringify({
      filters: {
        email: {
          $eq: email,
        },
      },
      fields: ["id", "isEnabled"],
      pagination: {
        pageSize: 1,
        page: 1,
      },
    });
    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/authorized-users?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: { tags: [CACHE_TAGS.users], revalidate: 900 },
      },
    );
    const data = await response.json();
    const authorizedUsers = flattenAttributes(data.data);
    return authorizedUsers.length > 0 && authorizedUsers[0]["isEnabled"];
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch authorized users data.");
  }
}

// fetching content editors
export async function fetchContentEditors(): Promise<AuthorizedUser[]> {
  const pageSize = 100;
  let page = 1;
  let allEditors: AuthorizedUser[] = [];

  while (true) {
    const query = qs.stringify({
      filters: {
        roles: {
          title: {
            $eq: "Content Editor",
          },
        },
      },
      fields: ["id", "firstName", "lastName", "email"],
      populate: {},
      sort: ["lastName"],
      pagination: {
        pageSize,
        page,
      },
    });

    const response = await fetch(
      `${NEXT_PUBLIC_STRAPI_API_URL}/api/authorized-users?${query}`,
      {
        headers: {
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: { tags: [CACHE_TAGS.authors], revalidate: 3600 },
      },
    );

    if (!response.ok) {
      throw new Error("Could not get content editors");
    }

    const data = await response.json();
    const editors = flattenAttributes(data.data);
    allEditors = allEditors.concat(editors);

    if (editors.length < pageSize) break;
    page++;
  }

  return allEditors;
}
