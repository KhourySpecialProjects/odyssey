"use server";
import { fetchAPI, STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { AuthorizedUser } from "@/types";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import {
  AuthorizedUserSchema,
  UpdateUserInfoSchema,
  UpdateUserInfoSelfSchema,
} from "../validations/authorized-user";
import { getAuthorizedUserRoleIdByTitle } from "./authorized-user-roles";
import { AuthorizedUserRoleTitle } from "../globals";
import { CACHE_TAGS } from "../cache-tags";
import { getAuthorizedUsersByEmails } from "./authorized-user-server";
import { requireRole } from "../auth/require-role";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "../strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";

const SearchQuerySchema = z.string().trim().min(1).max(100);
const UserIdsSchema = z.array(z.number().int().positive()).max(200);
const EmailListSchema = z.array(z.string().trim().email().max(254)).max(200);

const NEXT_PUBLIC_STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

export async function searchAuthorizedUsers(query: string) {
  // Any signed-in user (friend search, group and author pickers). A fixed,
  // narrow query: 20 rows, no roles or account state.
  const auth = await requireRole([]);
  if (!auth.ok) {
    throw new Error("User not authenticated");
  }
  const parsed = SearchQuerySchema.safeParse(query);
  if (!parsed.success) return [];

  return fetchAPI<AuthorizedUser[]>("/authorized-users", {
    urlParams: {
      filters: {
        $or: [
          { email: { $containsi: parsed.data } },
          { firstName: { $containsi: parsed.data } },
          { lastName: { $containsi: parsed.data } },
        ],
      },
      fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
      pagination: { pageSize: 20, page: 1 },
    },
    next: { tags: [CACHE_TAGS.users], revalidate: 900 },
  });
}

/**
 * Looks up the picker fields for known user ids, so the group and author
 * pickers can show chips for people already selected. Any signed-in user, a
 * fixed query, at most 200 ids. Same fields `searchAuthorizedUsers` returns,
 * plus the profile fields an author card shows.
 */
export async function fetchUserCards(ids: number[]) {
  const auth = await requireRole([]);
  if (!auth.ok) {
    throw new Error("User not authenticated");
  }
  const parsed = UserIdsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];

  return fetchAPI<AuthorizedUser[]>("/authorized-users", {
    urlParams: {
      filters: { id: { $in: parsed.data } },
      fields: [
        "id",
        "firstName",
        "lastName",
        "profilePhoto",
        "bio",
        "linkedin",
        "github",
        "website",
      ],
<<<<<<< HEAD
      pagination: { pageSize: 200, page: 1 },
    },
    next: { tags: [CACHE_TAGS.users], revalidate: 900 },
  });
=======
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
>>>>>>> origin/develop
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

  // Each missing email becomes a live account, so refuse anything that isn't a
  // list of at most 200 well-formed addresses.
  const parsedEmails = EmailListSchema.safeParse(emails);
  if (!parsedEmails.success) throw new Error("invalid_input");
  emails = parsedEmails.data;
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
