"use server";
import {
  fetchAPI,
  flattenAttributes,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "@/lib/utils";
import { AuthorizedUser } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import { revalidateTag } from "next/cache";
import qs from "qs";
import {
  AuthorizedUserSchema,
  UpdateUserInfoSchema,
  UpdateUserInfoSelfSchema,
} from "../validations/authorized-user";
import { getAuthorizedUserRoleIdByTitle } from "./authorized-user-roles";
import { AuthorizedUserRoleTitle } from "../globals";
import { CACHE_TAGS } from "../cache-tags";
import { USER_POPULATES } from "./user-populates";
import { getCurrentUser } from "../auth/session";
import { requireRole } from "../auth/require-role";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "../strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";

const NEXT_PUBLIC_STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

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

export async function searchAuthorizedUsers(query: string) {
  const user = await getCurrentUser();
  if (!user?.email) {
    throw new Error("User not authenticated");
  }

  return fetchAPI<AuthorizedUser[]>("/authorized-users", {
    urlParams: {
      filters: {
        $or: [
          { email: { $containsi: query } },
          { firstName: { $containsi: query } },
          { lastName: { $containsi: query } },
        ],
      },
      fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
      pagination: { pageSize: 20, page: 1 },
    },
    next: { tags: [CACHE_TAGS.users], revalidate: 900 },
  });
}

// Gets just one enrollment but also returns the response metadata to get pagination data
export async function fetchAuthorizedUsersMetadata({
  sort,
  filters,
  pagination = { pageSize: 1, page: 1 },
  populate,
  fields = ["id"],
}: StrapiRequestParams = {}): Promise<{
  data: AuthorizedUser[];
  meta: {
    pagination: {
      page: number;
      pageCount: number;
      pageSize: number;
      total: number;
    };
  };
}> {
  const path = `/authorized-users`;
  const urlParams = {
    sort,
    filters,
    populate,
    fields,
    pagination,
  };

  try {
    const response = await fetchAPI<{
      data: AuthorizedUser[];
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
      next: { tags: [CACHE_TAGS.users], revalidate: 900 },
      flattenResponse: false,
    });

    return response;
  } catch (error) {
    console.error("Error fetching authorized users metadata:", error);
    return Promise.reject(new Error("Error getting authorized users metadata"));
  }
}

export async function fetchContentCreators(): Promise<AuthorizedUser[]> {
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
        roles: {
          fields: ["id", "title"],
        },
        blocked: {
          fields: ["id"],
        },
        was_blocked: {
          fields: ["id"],
        },
        droplets: {
          fields: ["id"],
        },
      },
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

export async function fetchWebsiteCreators(): Promise<AuthorizedUser[]> {
  try {
    const query = qs.stringify({
      filters: {
        email: {
          $in: WEBSITE_CREATOR_ORDER,
        },
      },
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
        roles: {
          fields: ["id", "title"],
        },
        blocked: {
          fields: ["id"],
        },
        was_blocked: {
          fields: ["id"],
        },
      },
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

    return creators;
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

const CreateAuthorizedUser = AuthorizedUserSchema.omit({
  id: true,
});

// Roles that may create plain User accounts. These are the roles that can
// manage groups / reach /faculty, and they can only ever create the User role;
// assigning any other role stays System Admin only.
const USER_PROVISIONING_ROLES = [
  AuthorizedUserRoleTitle.SysAdmin,
  AuthorizedUserRoleTitle.Faculty,
  AuthorizedUserRoleTitle.ContentCreator,
];

export async function createAuthorizedUser(
  formData: FormData,
  roleID?: number,
) {
  // --- Auth gate ---
  // Every export in this "use server" module is a callable endpoint, so the
  // caller-supplied `roleID` is attacker-controlled input. Without this gate a
  // signed-in user could invoke this action directly and mint an account
  // holding any role, including System Admin. So an explicit `roleID` requires
  // System Admin; without one the account gets the User role, which the
  // provisioning roles may create.
  const auth = await requireRole(
    roleID === undefined
      ? USER_PROVISIONING_ROLES
      : [AuthorizedUserRoleTitle.SysAdmin],
  );
  if (!auth.ok) {
    return { ok: false, error: auth.error, data: null };
  }

  if (roleID === undefined) {
    roleID = await getAuthorizedUserRoleIdByTitle(AuthorizedUserRoleTitle.User);
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!formData.get("email")) {
    return { ok: false, error: "No email provided", data: null };
  }
  if (!emailRegex.test(formData.get("email") as string)) {
    return { ok: false, error: "Not a valid email", data: null };
  }

  const { email, isEnabled } = CreateAuthorizedUser.parse({
    email: formData.get("email"),
    isEnabled: formData.get("isEnabled"),
  });

  try {
    const dataToSend = {
      data: {
        email,
        isEnabled,
        roles: {
          set: [await resolveDocumentId("authorized-user-roles", roleID)],
        },
      },
    };

    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/authorized-users",
      {
        method: "POST",
        body: JSON.stringify(dataToSend),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );
    const data = await response.json();
    if (!response.ok || (response.ok && data.error))
      return { ok: false, error: data.error.message, data: null };
  } catch (err) {
    if (err instanceof StrapiEntryNotFoundError) {
      // Strapi used to reject a relation to a missing role with a 400.
      return { ok: false, error: err.message, data: null };
    }
    console.error(err);
    return { error: "Database Error: Failed to Create Authorized User." };
  }

  revalidateTag(CACHE_TAGS.users);
  return { message: `User ${email} created!`, ok: true };
}

export async function createBatchAuthorizedUsers(emails: string[]) {
  // --- Auth gate --- this always assigns the User role, so the provisioning
  // roles may call it (no caller-chosen role to escalate with).
  const auth = await requireRole(USER_PROVISIONING_ROLES);
  if (!auth.ok) {
    return { ok: false, error: auth.error, data: null };
  }

  try {
    const roleID = await getAuthorizedUserRoleIdByTitle(
      AuthorizedUserRoleTitle.User,
    );

    const results = {
      successful: [] as string[],
      failed: [] as { email: string; reason: string }[],
    };

    const createUserPromises = emails.map(async (email) => {
      try {
        const dataToSend = {
          data: {
            email,
            isEnabled: true,
            roles: {
              set: [await resolveDocumentId("authorized-user-roles", roleID)],
            },
          },
        };

        const response = await fetch(
          NEXT_PUBLIC_STRAPI_API_URL + "/api/authorized-users",
          {
            method: "POST",
            body: JSON.stringify(dataToSend),
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
              ...STRAPI_RESPONSE_FORMAT_HEADER,
            },
          },
        );
        const data = await response.json();

        if (!response.ok || (response.ok && data.error)) {
          results.failed.push({
            email,
            reason: data.error?.message || `HTTP ${response.status}`,
          });
        } else {
          results.successful.push(email);
        }
      } catch (error) {
        results.failed.push({
          email,
          reason: error instanceof Error ? error.message : "Unknown error",
        });
      }
    });

    await Promise.all(createUserPromises);

    revalidateTag(CACHE_TAGS.users);
    return {
      ok: true,
      data: results,
      message: `Successfully created ${results.successful.length} users, ${results.failed.length} failed`,
    };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to create batch authorized users.",
      data: null,
    };
  }
}

export async function updateUserInfo(
  userId: number,
  updates: {
    first?: string | null;
    last?: string | null;
    bio?: string | null;
    roles?: AuthorizedUserRoleTitle[];
    profilePhoto?: string | null;
    isEnabled?: boolean;
    isPublic?: boolean;
    firstTime?: boolean;
    mentorPersonalization?: boolean;
    linkedin?: string | null;
    github?: string | null;
    photo?: string | null;
    website?: string | null;
  },
): Promise<{ ok: boolean; error?: unknown; data: null }> {
  // --- Auth gate ---
  const auth = await requireRole([]); // any authenticated user
  if (!auth.ok) {
    return { ok: false, error: auth.error, data: null };
  }
  const isSelf = auth.user.id === userId;
  // Self-only: not even an admin sets another user's Mentor choice
  if (!isSelf && updates.mentorPersonalization !== undefined) {
    return { ok: false, error: "forbidden", data: null };
  }
  const isAdmin = auth.user.roles.some(
    (r) => r === AuthorizedUserRoleTitle.SysAdmin,
  );
  if (!isSelf && !isAdmin) {
    return { ok: false, error: "forbidden", data: null };
  }

  // --- Input validation ---
  // For non-admins editing self: use the restricted schema (.strict() rejects
  // admin-only fields like roles/isEnabled).  For admins: use the full schema.
  const parseResult = isAdmin
    ? UpdateUserInfoSchema.safeParse(updates)
    : UpdateUserInfoSelfSchema.safeParse(updates);

  if (!parseResult.success) {
    return { ok: false, error: "invalid_input", data: null };
  }

  // parseResult.data has been stripped/validated.  For self-only users the
  // .strict() schema has already rejected any admin-only fields; for admins the
  // .strip() schema has removed unknown keys.
  const safeUpdates = parseResult.data;

  try {
    const {
      first,
      last,
      bio,
      roles,
      profilePhoto,
      isEnabled,
      isPublic,
      firstTime,
      mentorPersonalization,
      linkedin,
      github,
      photo,
      website,
    } = safeUpdates as typeof updates; // cast: Zod output shape matches input
    const roleIds = roles
      ? await Promise.all(
          roles.map((role) => getAuthorizedUserRoleIdByTitle(role)),
        )
      : [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {}; // Strapi body is untyped by design

    if (first !== undefined) data.firstName = first;
    if (last !== undefined) data.lastName = last;
    if (bio !== undefined) data.bio = bio;
    if (profilePhoto !== undefined) data.profilePhoto = profilePhoto;
    if (isEnabled !== undefined) data.isEnabled = isEnabled;
    if (isPublic !== undefined) data.isPublic = isPublic;
    if (firstTime !== undefined) data.firstTime = firstTime;
    if (mentorPersonalization !== undefined)
      data.mentorPersonalization = mentorPersonalization;
    if (linkedin !== undefined) data.linkedin = linkedin;
    if (github !== undefined) data.github = github;
    if (website !== undefined) data.website = website;
    if (photo !== undefined) data.profilePhoto = photo;
    try {
      if (roles && roles.length > 0) {
        data.roles = {
          set: await resolveDocumentIds("authorized-user-roles", roleIds),
        };
      }

      const res = await fetch(
        await strapiEntryUrl("authorized-users", userId),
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
      // A refused save must not look saved (the toggle reverts on ok:false).
      if (!res.ok) {
        console.error("Error updating user info: PUT status", res.status);
        return { ok: false, error: "update_failed", data: null };
      }
    } catch (err) {
      // A missing user has nothing to update; keep ignoring it.
      if (!(err instanceof StrapiEntryNotFoundError)) throw err;
    }
    // firstTime and isPublic never appear in another user's cached view: the
    // user lists/search (`users`) and creator lists (`authors`) don't select
    // them, and every other read of them goes through
    // getAuthorizedUserByEmail, which carries the per-user tag. Any other
    // field (names, photo, links, roles, isEnabled) is visible in those lists,
    // so it still needs the global sweep. Unknown fields default to global.
    const SELF_ONLY_FIELDS = new Set([
      "firstTime",
      "isPublic",
      "mentorPersonalization",
    ]);
    const selfOnlyChange =
      isSelf && Object.keys(data).every((key) => SELF_ONLY_FIELDS.has(key));

    if (isSelf) {
      revalidateTag(CACHE_TAGS.user(auth.user.email));
    }
    if (!selfOnlyChange) {
      revalidateTag(CACHE_TAGS.users);
      revalidateTag(CACHE_TAGS.authors);
    }
    return { ok: true, data: null };
  } catch (error) {
    console.error("Error updating user info:", error);
    return { ok: false, error, data: null };
  }
}

const DeleteAuthorizedUser = AuthorizedUserSchema.omit({
  email: true,
  isEnabled: true,
});
export async function deleteAuthorizedUser(formData: FormData) {
  // --- Auth gate ---
  // Unguarded, this let any caller delete any account by id. It also enabled
  // the delete-then-recreate escalation: remove your own record, then call
  // createAuthorizedUser with a privileged roleID for the same email.
  const auth = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!auth.ok) {
    return { ok: false, error: auth.error, data: null };
  }

  const { id } = DeleteAuthorizedUser.parse({
    id: formData.get("id"),
  });

  try {
    const response = await fetch(await strapiEntryUrl("authorized-users", id), {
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
        error: body?.error?.message ?? "Failed to delete authorized user.",
        data: null,
      };
  } catch (err) {
    if (err instanceof StrapiEntryNotFoundError) {
      // Same result as the 404 body Strapi used to return.
      return { ok: false, error: "Not Found", data: null };
    }
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to Delete Authorized User.",
      data: null,
    };
  }

  revalidateTag(CACHE_TAGS.users);
  revalidateTag(CACHE_TAGS.authors);
  // Previously fell through with no return, so callers checking `res.ok`
  // dereferenced undefined on the success path.
  return { ok: true, error: null, data: null };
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

/**
 * Resolves a list of emails to authorized user IDs.
 * Creates authorized users for any emails that don't exist yet.
 * Returns an array of user IDs.
 */
export async function resolveEmailsToUserIds(
  emails: string[],
): Promise<number[]> {
  // Creates User-role accounts for missing emails, so gate on the provisioning
  // roles. Throw: the return type has no error channel and callers catch.
  const auth = await requireRole(USER_PROVISIONING_ROLES);
  if (!auth.ok) throw new Error(auth.error);

  if (emails.length === 0) return [];

  const existingUsers = await getAuthorizedUsersByEmails(emails);
  const existingEmailSet = new Set(
    existingUsers.map((u) => u.email.toLowerCase()),
  );
  const missingEmails = emails.filter(
    (e) => !existingEmailSet.has(e.toLowerCase()),
  );

  if (missingEmails.length > 0) {
    await Promise.all(
      missingEmails.map(async (email) => {
        try {
          const formData = new FormData();
          formData.append("email", email);
          formData.append("isEnabled", "true");
          // No roleID: the account gets the User role.
          const result = await createAuthorizedUser(formData);
          if (!result.ok) {
            console.error(`Failed to create user: ${email}`, result);
          }
        } catch (error) {
          console.error(`Failed to create user: ${email}`, error);
        }
      }),
    );

    const newUsers = await getAuthorizedUsersByEmails(missingEmails);
    existingUsers.push(...newUsers);
  }

  return existingUsers.map((u) => u.id);
}
