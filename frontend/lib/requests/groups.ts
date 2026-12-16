"use server";

import { Group } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import { fetchAPI, STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import type { Droplet, DueDate, Playlist } from "@/types";
import { revalidateTag } from "next/cache";
import { enrollInPlaylist } from "./playlist-enrollment-server";
import { createEnrollmentDirect } from "./enrollment-server";
import { enrollInVoyageDirect } from "./voyage-enrollment-server";
import { CACHE_TAGS } from "../cache-tags";
import { requireRole } from "@/lib/auth/require-role";
import { withAuth, assertOwner, type AuthUser } from "@/lib/auth/guards";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "@/lib/strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";
import { SetGroupArchivedForMeSchema } from "@/lib/validations/group";
import { fetchAllPages } from "@/lib/strapi-pagination";

// Minimal shape of a due-date row, as read by the pagination helpers below.
type ExistingDueDate = {
  id: number;
  documentId: string;
  authorized_user?: { id: number } | null;
};

const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

type GroupRole = "members" | "managers" | "admins";
const GROUP_ROLES: readonly GroupRole[] = ["members", "managers", "admins"];

/** Roles that may create a group. */
const GROUP_CREATOR_ROLES = [
  AuthorizedUserRoleTitle.Faculty,
  AuthorizedUserRoleTitle.SysAdmin,
];

/** Ids only: enough to decide who the caller is in a group. */
const GROUP_ACCESS_POPULATE = {
  creator: { fields: ["id"] },
  admins: { fields: ["id"] },
  managers: { fields: ["id"] },
  members: { fields: ["id"] },
};

type GroupAccessResult =
  | { ok: true; group: Group }
  | { ok: false; error: "forbidden" };

/**
 * Loads a group fresh from Strapi (never cached, never from the client) and
 * checks the caller against its people. "manage" lets in the creator, admins
 * and managers; "read" also lets in members. A System Admin passes either.
 * A group that doesn't exist is "forbidden", so a caller can't probe ids.
 */
async function authorizeGroup(
  user: AuthUser,
  groupId: number,
  level: "manage" | "read",
  extraPopulate: Record<string, unknown> = {},
): Promise<GroupAccessResult> {
  const groups = await fetchAPI<Group[]>("/groups", {
    urlParams: {
      filters: { id: { $eq: groupId } },
      fields: ["id", "documentId"],
      populate: { ...GROUP_ACCESS_POPULATE, ...extraPopulate },
      pagination: { pageSize: 1, page: 1 },
    },
    next: { tags: [CACHE_TAGS.allGroups], revalidate: 0 },
  });
  const group = groups?.[0];
  if (!group) return { ok: false, error: "forbidden" };
  return authorizeLoadedGroup(user, group, level);
}

/** The same check, for a group a read already loaded with the access ids. */
function authorizeLoadedGroup(
  user: AuthUser,
  group: Group,
  level: "manage" | "read",
): GroupAccessResult {
  const ids = [
    group.creator?.id,
    ...(group.admins ?? []).map((u) => u.id),
    ...(group.managers ?? []).map((u) => u.id),
    ...(level === "read" ? (group.members ?? []).map((u) => u.id) : []),
  ];
  const owner = assertOwner(ids, user);
  return owner.ok ? { ok: true, group } : { ok: false, error: owner.error };
}

const PEOPLE_EMAIL = { fields: ["id", "email"] };

/**
 * Groups the signed-in user manages (creator, admin or manager). The caller
 * comes from the session; a signed-out caller gets an empty list.
 */
export async function getManagedGroups(): Promise<Group[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  const me = gate.user.id;

  return await fetchAPI<Group[]>("/groups", {
    urlParams: {
      sort: ["groupName:asc"],
      filters: {
        $or: [
          { creator: { id: { $eq: me } } },
          { admins: { id: { $eq: me } } },
          { managers: { id: { $eq: me } } },
        ],
      },
      populate: {
        members: PEOPLE_EMAIL,
        admins: PEOPLE_EMAIL,
        managers: PEOPLE_EMAIL,
        creator: PEOPLE_EMAIL,
      },
      fields: ["id", "groupName", "slug", "semester", "isArchived"],
      pagination: { pageSize: 25, page: 1 },
    },
    next: { tags: [CACHE_TAGS.allGroups], revalidate: 900 },
  });
}

/**
 * A group by slug with its people's emails, for its creator, admins and
 * managers (or a System Admin). Anyone else gets null.
 */
export async function getGroupBySlug(slug: string): Promise<Group | null> {
  const gate = await requireRole([]);
  if (!gate.ok) return null;

  const groups = await fetchAPI<Group[]>("/groups", {
    urlParams: {
      filters: { slug: { $eq: slug } },
      populate: {
        members: PEOPLE_EMAIL,
        admins: PEOPLE_EMAIL,
        managers: PEOPLE_EMAIL,
        creator: PEOPLE_EMAIL,
      },
      pagination: { pageSize: 1, page: 1 },
    },
    next: { tags: [CACHE_TAGS.allGroups], revalidate: 900 },
  });
  const group = groups[0];
  if (!group) return null;
  const access = authorizeLoadedGroup(gate.user, group, "manage");
  return access.ok ? group : null;
}

/**
 * A group by numeric id for its people (members included) and System Admins.
 * Anyone else gets null.
 */
export async function getGroupByID(id: number): Promise<Group | null> {
  const gate = await requireRole([]);
  if (!gate.ok) return null;

  const groups = await fetchAPI<Group[]>("/groups", {
    urlParams: {
      filters: { id: { $eq: id } },
      populate: {
        members: {
          populate: { playlists: { fields: ["id", "name"] } },
          fields: ["id", "email"],
        },
        admins: PEOPLE_EMAIL,
        managers: PEOPLE_EMAIL,
        creator: PEOPLE_EMAIL,
        droplets: { fields: ["id"] },
        playlists: {
          populate: {
            droplets: {
              fields: ["id", "name", "slug", "type", "focusArea", "difficulty"],
            },
          },
          fields: ["id", "name", "slug"],
        },
        voyages: { fields: ["id", "name", "slug"] },
      },
      pagination: { pageSize: 1, page: 1 },
    },
    next: { tags: [CACHE_TAGS.allGroups], revalidate: 900 },
  });
  const group = groups[0];
  if (!group) return null;
  const access = authorizeLoadedGroup(gate.user, group, "read");
  return access.ok ? group : null;
}

/**
 * Every group the signed-in user belongs to (creator, admin, manager or
 * member). The caller comes from the session; signed out gets an empty list.
 */
export async function getUserGroups(): Promise<Group[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  const me = gate.user.id;

  const baseParams = {
    sort: ["groupName:asc"],
    filters: {
      $or: [
        { creator: { id: { $eq: me } } },
        { admins: { id: { $eq: me } } },
        { managers: { id: { $eq: me } } },
        { members: { id: { $eq: me } } },
      ],
    },
    populate: {
      members: PEOPLE_EMAIL,
      admins: PEOPLE_EMAIL,
      managers: PEOPLE_EMAIL,
      creator: { fields: ["id", "email", "firstName", "lastName"] },
      users_archived: { fields: ["id"] },
    },
    fields: ["id", "groupName", "slug", "semester", "isArchived"],
  };

  // Every page carries the per-user tag so refreshUserGroups can invalidate
  // the whole paginated list for this user, not just one page of it.
  const cacheOptions = {
    tags: [CACHE_TAGS.allGroups, CACHE_TAGS.userGroups(me)],
    revalidate: 900,
  };

  // The result covers all four roles at once and callers split it by role
  // afterwards, so a single page would silently drop groups from whichever
  // roles sort last. Walk every page.
  const pageSize = 100;
  let page = 1;
  let allGroups: Group[] = [];

  while (true) {
    const groupPage = await fetchAPI<Group[]>("/groups", {
      urlParams: { ...baseParams, pagination: { pageSize, page } },
      next: cacheOptions,
    });

    if (!groupPage || groupPage.length === 0) break;
    allGroups = allGroups.concat(groupPage);
    if (groupPage.length < pageSize) break;
    page++;
  }

  return allGroups;
}

/**
 * Clears the caller's cached group list so /g/dashboard reads Strapi now
 * instead of waiting out the 900s TTL. Identity comes from the session, never
 * from the client. Invalidates only the caller's per-user tag.
 */
export async function refreshUserGroups(): Promise<
  { ok: true } | { ok: false; error: "unauthenticated" | "forbidden" }
> {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error };
  revalidateTag(CACHE_TAGS.userGroups(gate.user.id));
  return { ok: true };
}

type MemberUpdates = {
  connect?: { role: GroupRole; userIds: number[] };
  disconnect?: { role: GroupRole; userIds: number[] };
};

type GroupWriteResult<T = Group> =
  | { ok: true; error: null; data: T }
  | { ok: false; error: string; data: null };

/**
 * Writes member changes to a group the caller was already authorized for.
 * No auth of its own: only the exports below call it, after their own gate.
 * `group` was loaded by `authorizeGroup`, so its documentId is the server's.
 */
async function applyMemberUpdates(
  group: Group,
  { connect, disconnect }: MemberUpdates,
): Promise<GroupWriteResult> {
  // The role names a relation field on the group, so only the three people
  // fields are allowed through (never e.g. `creator`).
  for (const change of [connect, disconnect]) {
    if (change && !GROUP_ROLES.includes(change.role)) {
      return { ok: false, error: "Invalid role", data: null };
    }
  }

  // Build the data object based on provided updates. Relation values are
  // documentIds on Strapi v5.
  const data: Record<string, { connect?: string[]; disconnect?: string[] }> =
    {};

  if (connect) {
    data[connect.role] = {
      connect: await resolveDocumentIds("authorized-users", connect.userIds),
    };
  }

  if (disconnect) {
    data[disconnect.role] = {
      ...data[disconnect.role],
      disconnect: await resolveDocumentIds(
        "authorized-users",
        disconnect.userIds,
      ),
    };
  }

  const result = await fetchAPI<Group>(`/groups/${group.documentId}`, {
    options: {
      method: "PUT",
      body: JSON.stringify({ data }),
    },
  });
  revalidateTag(CACHE_TAGS.allGroups);
  revalidateTag(CACHE_TAGS.allDueDates);
  revalidateTag(CACHE_TAGS.allUserDashboards);
  return { ok: true, error: null, data: result };
}

/**
 * Updates the members of a group. Only the group's creator, admins and
 * managers (or a System Admin) can.
 */
export async function updateGroupMembers(
  groupId: number,
  updates: MemberUpdates,
) {
  return withAuth([], async (user) => {
    const access = await authorizeGroup(user, groupId, "manage");
    if (!access.ok) return { ok: false, error: access.error, data: null };
    return applyMemberUpdates(access.group, updates);
  });
}

/** Adds members to a group. Same rule as `updateGroupMembers`. */
export async function addGroupMembers(
  groupId: number,
  userIds: number[],
  role: GroupRole = "members",
) {
  return withAuth([], async (user) => {
    const access = await authorizeGroup(user, groupId, "manage");
    if (!access.ok) return { ok: false, error: access.error, data: null };
    return applyMemberUpdates(access.group, { connect: { role, userIds } });
  });
}

/** Removes members from a group. Same rule as `updateGroupMembers`. */
export async function removeGroupMembers(
  groupId: number,
  userIds: number[],
  role: GroupRole = "members",
) {
  return withAuth([], async (user) => {
    const access = await authorizeGroup(user, groupId, "manage");
    if (!access.ok) return { ok: false, error: access.error, data: null };
    return applyMemberUpdates(access.group, {
      disconnect: { role, userIds },
    });
  });
}

/** Moves a user between roles in a group. Same rule as `updateGroupMembers`. */
export async function changeGroupMemberRole(
  groupId: number,
  userId: number,
  fromRole: GroupRole,
  toRole: GroupRole,
) {
  return withAuth([], async (user) => {
    const access = await authorizeGroup(user, groupId, "manage");
    if (!access.ok) return { ok: false, error: access.error, data: null };
    return applyMemberUpdates(access.group, {
      disconnect: { role: fromRole, userIds: [userId] },
      connect: { role: toRole, userIds: [userId] },
    });
  });
}

/**
 * Creates a group. Faculty and System Admins only; the creator is always the
 * signed-in user.
 */
export async function createGroup(data: {
  groupName: string;
  description?: string;
  semester?: string;
  initialMembers?: {
    admins?: number[];
    managers?: number[];
    memberIds?: number[];
  };
  droplets?: number[];
  playlists?: number[];
  voyages?: number[];
}): Promise<GroupWriteResult> {
  const gate = await requireRole(GROUP_CREATOR_ROLES);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  const user = gate.user;
  const path = `/groups`;
  const {
    groupName,
    description,
    semester = "Open Membership",
    initialMembers,
    droplets,
    playlists,
    voyages,
  } = data;

  const [
    creatorDocId,
    adminDocIds,
    managerDocIds,
    memberDocIds,
    dropletDocIds,
    playlistDocIds,
    voyageDocIds,
  ] = await Promise.all([
    resolveDocumentId("authorized-users", user),
    initialMembers?.admins &&
      resolveDocumentIds("authorized-users", initialMembers.admins),
    initialMembers?.managers &&
      resolveDocumentIds("authorized-users", initialMembers.managers),
    initialMembers?.memberIds &&
      resolveDocumentIds("authorized-users", initialMembers.memberIds),
    droplets && resolveDocumentIds("droplets", droplets),
    playlists && resolveDocumentIds("playlists", playlists),
    voyages && resolveDocumentIds("voyages", voyages),
  ]);

  // Build the creation data object (relation values are documentIds)
  const createData = {
    groupName,
    description,
    semester,
    slug: `${groupName.replace(/\s+/g, "-").toLowerCase()}-${Math.floor(Math.random() * 90000) + 10000}`,
    creator: creatorDocId,
    ...(adminDocIds && { admins: { set: adminDocIds } }),
    ...(managerDocIds && { managers: { set: managerDocIds } }),
    ...(memberDocIds && { members: { set: memberDocIds } }),
    ...(dropletDocIds && { droplets: { connect: dropletDocIds } }),
    ...(playlistDocIds && { playlists: { connect: playlistDocIds } }),
    ...(voyageDocIds && { voyages: { connect: voyageDocIds } }),
  };
  const result = await fetchAPI<Group>(path, {
    options: {
      method: "POST",
      body: JSON.stringify({ data: createData }),
    },
  });
  revalidateTag(CACHE_TAGS.allGroups);
  revalidateTag(CACHE_TAGS.allUserDashboards);

  return { ok: true, error: null, data: result };
}

/**
 * The group page's data: people, droplets, playlists and voyages. Only the
 * group's people (members included) and System Admins get it; anyone else,
 * signed out included, gets null.
 */
export async function getGroupBySlugV2(slug: string): Promise<Group | null> {
  const gate = await requireRole([]);
  if (!gate.ok) return null;

  const populate = {
    members: {
      fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
    },
    admins: {
      fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
    },
    managers: {
      fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
    },
    creator: {
      fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
    },
    droplets: {
      fields: [
        "id",
        "name",
        "slug",
        "status",
        "focusArea",
        "difficulty",
        "type",
        "averageRating",
        "description",
      ],
      populate: {
        lessons: {
          fields: ["id", "name", "slug", "type"],
        },
      },
      sort: "name:asc",
    },
    playlists: {
      fields: ["id", "name", "slug", "isPublic"],
      populate: {
        droplets: {
          fields: ["id", "name", "slug", "type"],
        },
      },
      sort: "name:asc",
    },
    voyages: {
      fields: ["id", "name", "slug", "status"],
      sort: "name:asc",
      populate: {
        voyage_nodes: {
          fields: [
            "id",
            "label",
            "orderIndex",
            "isMainPath",
            "branchType",
            "nodeType",
          ],
          populate: {
            playlist: {
              fields: ["id", "name", "slug"],
              populate: { droplets: { fields: ["id", "name", "slug"] } },
            },
          },
          sort: "orderIndex:asc",
        },
      },
    },
  };
  const path = `/groups`;
  const urlParams = {
    filters: {
      slug: { $eq: slug },
    },
    populate,
    fields: ["*", "dropletDueDates"],
  };

  const groups = await fetchAPI<Group[]>(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.allGroups], revalidate: 900 },
  });

  const group = groups[0];
  if (!group) return null;
  const access = authorizeLoadedGroup(gate.user, group, "read");
  return access.ok ? group : null;
}

/**
 * Edits a group. Only its creator, admins and managers (or a System Admin)
 * can. Writes to the group the check loaded, never to a client documentId.
 */
export async function updateGroup(
  groupId: number,
  data: {
    groupName?: string;
    description?: string;
    semester?: string;
    isArchived?: boolean;
    admins?: number[];
    managers?: number[];
    memberIds?: number[];
    droplets?: Array<{
      id: number;
      name?: string;
      slug?: string;
      focusArea?: string;
      type?: string;
      order?: number;
      lessons?: Array<{
        id: number;
        name?: string;
        slug?: string;
      }>;
    }>;
    playlists?: Array<{
      id: number;
      name?: string;
      slug?: string;
      isPublic?: boolean;
      duration?: string;
      order?: number;
      droplets?: Array<{
        id: number;
        name?: string;
      }>;
    }>;
    voyages?: Array<{
      id: number;
      name?: string;
      slug?: string;
    }>;
  },
): Promise<GroupWriteResult> {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  const access = await authorizeGroup(gate.user, groupId, "manage");
  if (!access.ok) return { ok: false, error: access.error, data: null };
  const path = `/groups/${access.group.documentId}`;

  const dataToSend: Record<string, unknown> = {};

  if (data.groupName) dataToSend.groupName = data.groupName;
  if (data.description) dataToSend.description = data.description;
  if (data.semester) dataToSend.semester = data.semester;
  if (data.isArchived !== undefined) dataToSend.isArchived = data.isArchived;

  // Relation values are documentIds on Strapi v5. These objects come from the
  // caller, so resolve their numeric ids rather than trusting a documentId.
  if (data.admins) {
    dataToSend.admins = {
      set: await resolveDocumentIds("authorized-users", data.admins),
    };
  }

  if (data.managers) {
    dataToSend.managers = {
      set: await resolveDocumentIds("authorized-users", data.managers),
    };
  }

  if (data.memberIds) {
    dataToSend.members = {
      set: await resolveDocumentIds("authorized-users", data.memberIds),
    };
  }

  if (data.droplets) {
    dataToSend.droplets = {
      set: await resolveDocumentIds(
        "droplets",
        data.droplets.map((d) => d.id),
      ),
    };
  }

  if (data.playlists) {
    dataToSend.playlists = {
      set: await resolveDocumentIds(
        "playlists",
        data.playlists.map((p) => p.id),
      ),
    };
  }

  if (data.voyages) {
    dataToSend.voyages = {
      set: await resolveDocumentIds(
        "voyages",
        data.voyages.map((v) => v.id),
      ),
    };
  }

  const result = await fetchAPI<Group>(path, {
    options: {
      method: "PUT",
      body: JSON.stringify({ data: dataToSend }),
    },
  });

  revalidateTag(CACHE_TAGS.allGroups);
  revalidateTag(CACHE_TAGS.allDueDates);
  revalidateTag(CACHE_TAGS.allUserDashboards);

  return { ok: true, error: null, data: result };
}

/**
 * Enrolls a group's members in everything the group assigns. Only the group's
 * creator, admins and managers (or a System Admin) can. The group is loaded
 * here from `groupId`, so a caller can't choose who gets enrolled in what.
 */
export async function enrollUsers(
  groupId: number,
): Promise<GroupWriteResult<null>> {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error, data: null };
  const access = await authorizeGroup(gate.user, groupId, "manage", {
    droplets: { fields: ["id"] },
    playlists: { fields: ["id"], populate: { droplets: { fields: ["id"] } } },
    voyages: { fields: ["id"] },
  });
  if (!access.ok) return { ok: false, error: access.error, data: null };
  const group = access.group;
  try {
    const allDropletIds = [
      ...(group.droplets?.map((d) => d.id) || []),
      ...(group.playlists?.flatMap((p) => p.droplets?.map((d) => d.id) || []) ||
        []),
    ];
    const uniqueDropletIds = [...new Set(allDropletIds)];
    const memberIds = group.members?.map((m) => m.id) || [];

    if (memberIds.length === 0) {
      return { ok: true, error: null, data: null };
    }

    // Need to collect existing enrollments if uniqueDropletIds is not empty
    const existingSet = new Set<string>();

    if (uniqueDropletIds.length > 0) {
      const pageSize = 250;
      let page = 1;

      while (true) {
        // 1 query: get all existing enrollments for these members + these droplets
        const existingEnrollments = await fetchAPI<
          { authorizedUser?: { id: number }; droplet?: { id: number } | null }[]
        >("/enrollments", {
          urlParams: {
            filters: {
              authorizedUser: { id: { $in: memberIds } },
              droplet: { id: { $in: uniqueDropletIds } },
            },
            fields: ["id"],
            populate: {
              authorizedUser: { fields: ["id"] },
              droplet: { fields: ["id"] },
            },
            pagination: { pageSize, page },
          },
        });

        if (!existingEnrollments || existingEnrollments.length === 0) break;

        for (const e of existingEnrollments) {
          if (e.authorizedUser?.id && e.droplet?.id) {
            existingSet.add(`${e.authorizedUser.id}-${e.droplet.id}`);
          }
        }

        if (existingEnrollments.length < pageSize) break;
        page++;
      }
    }

    const allTasks: Array<() => Promise<void>> = [];
    const failures: string[] = [];

    if (uniqueDropletIds.length > 0) {
      for (const member of group.members || []) {
        for (const dropletId of uniqueDropletIds) {
          if (!existingSet.has(`${member.id}-${dropletId}`)) {
            allTasks.push(async () => {
              try {
                await createEnrollmentDirect(member.id, dropletId);
              } catch (error) {
                const msg = `Failed to enroll user ${member.id} in droplet ${dropletId}`;
                console.error(msg, error);
                failures.push(msg);
              }
            });
          }
        }
      }
    }

    if (group.playlists && group.playlists.length > 0) {
      for (const member of group.members || []) {
        for (const playlist of group.playlists || []) {
          allTasks.push(async () => {
            try {
              await enrollInPlaylist(playlist.id, member.id);
            } catch (error) {
              const msg = `Failed to enroll user ${member.id} in playlist ${playlist.id}`;
              console.error(msg, error);
              failures.push(msg);
            }
          });
        }
      }
    }

    if (group.voyages && group.voyages.length > 0) {
      for (const member of group.members || []) {
        for (const voyage of group.voyages || []) {
          allTasks.push(async () => {
            const result = await enrollInVoyageDirect(member.id, voyage.id);
            if (!result.ok) {
              const msg = `Failed to enroll user ${member.id} in voyage ${voyage.id}`;
              console.error(msg, result.error);
              failures.push(msg);
            }
          });
        }
      }
    }

    // Process in chunks of 25 to avoid overwhelming Strapi
    const CHUNK_SIZE = 25;
    for (let i = 0; i < allTasks.length; i += CHUNK_SIZE) {
      const chunk = allTasks.slice(i, i + CHUNK_SIZE);
      await Promise.all(chunk.map((task) => task()));
    }

    if (failures.length > 0) {
      console.warn(
        `enrollUsers completed with ${failures.length} failures out of ${allTasks.length} tasks`,
      );
    }
    return { ok: true, error: null, data: null };
  } catch (error) {
    console.error("Error enrolling users:", error);
    throw error;
  }
}

//NEW REQUESTS FOR DUE DATE COLLECTION TYPE

// Due-date relations are written as documentIds on Strapi v5. The group and
// its members come from the server (`authorizeGroup`); the item's id comes
// from the caller, so only its numeric id is used - never a documentId.
async function resolveDueDateRelations(
  member: { id: number },
  group: Group,
  kind: "droplet" | "playlist",
  item: { id: number },
) {
  const [authorized_user, itemDocId, groupDocId] = await Promise.all([
    resolveDocumentId("authorized-users", member.id),
    resolveDocumentId(kind === "droplet" ? "droplets" : "playlists", item.id),
    resolveDocumentId("groups", group.id),
  ]);
  return { authorized_user, [kind]: itemDocId, group: groupDocId };
}

/**
 * Sets or clears a droplet's due date for every member of a group. Only the
 * group's creator, admins and managers (or a System Admin) can. The group and
 * its members are loaded here from `groupId`.
 */
export async function assignDropletDueDate(
  date: string | null,
  groupId: number,
  dropletId: number,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const access = await authorizeGroup(gate.user, groupId, "manage");
  if (!access.ok) return { success: false, error: access.error };
  const group = access.group;

  try {
    if (!group.members || group.members.length === 0) {
      return { success: false, error: "No members found in the group" };
    }

    const memberIds = group.members.map((m) => m.id);

    // Paginate to handle groups larger than Strapi's maxLimit
    const pageSize = 100;
    let page = 1;
    let allExistingDueDates: ExistingDueDate[] = [];

    while (true) {
      const dueDatePage = await fetchAPI<ExistingDueDate[]>("/due-dates", {
        urlParams: {
          filters: {
            authorized_user: { id: { $in: memberIds } },
            droplet: { id: { $eq: dropletId } },
            group: { id: { $eq: group.id } },
          },
          fields: ["id", "documentId", "dueDate"],
          populate: { authorized_user: { fields: ["id"] } },
          pagination: { pageSize, page },
        },
      });

      if (!dueDatePage || dueDatePage.length === 0) break;
      allExistingDueDates = allExistingDueDates.concat(dueDatePage);
      if (dueDatePage.length < pageSize) break;
      page++;
    }

    const existingMap = new Map(
      allExistingDueDates.map(
        (dd) =>
          [
            dd.authorized_user?.id,
            { id: dd.id, documentId: dd.documentId },
          ] as const,
      ),
    );

    const dueDatePromises = group.members.map(async (member) => {
      const existing = existingMap.get(member.id);

      if (existing) {
        const response = await fetch(
          await strapiEntryUrl("due-dates", existing),
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
              ...STRAPI_RESPONSE_FORMAT_HEADER,
            },
            body: JSON.stringify({
              data: {
                dueDate: date,
              },
            }),
          },
        );

        if (!response.ok) {
          console.error(
            `Failed to update due date for user ${member.id}:`,
            await response.text(),
          );
          return false;
        }
      } else {
        let relations: Awaited<ReturnType<typeof resolveDueDateRelations>>;
        try {
          relations = await resolveDueDateRelations(member, group, "droplet", {
            id: dropletId,
          });
        } catch (error) {
          if (!(error instanceof StrapiEntryNotFoundError)) throw error;
          console.error(`Failed to add due date for user ${member.id}:`, error);
          return false;
        }

        const response = await fetch(`${STRAPI_API_URL}/api/due-dates`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          body: JSON.stringify({
            data: {
              dueDate: date,
              ...relations,
            },
          }),
        });

        if (!response.ok) {
          console.error(
            `Failed to add due date for user ${member.id}:`,
            await response.text(),
          );
          return false;
        }
      }

      return true;
    });

    const results = await Promise.all(dueDatePromises);

    const anySuccessful = results.some((result) => result === true);
    const allSuccessful = results.every((result) => result === true);

    // Revalidate if ANY writes succeeded, even if some failed
    if (anySuccessful) {
      revalidateTag(CACHE_TAGS.allDueDates);
    }

    if (!allSuccessful) {
      return {
        success: false,
        error: "Failed to process due dates for some users",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("Error processing droplet due dates:", error);
    return { success: false, error: "Failed to process request" };
  }
}

/**
 * Sets or clears a playlist's due date for every member of a group. Only the
 * group's creator, admins and managers (or a System Admin) can. The group and
 * its members are loaded here from `groupId`.
 */
export async function assignPlaylistDueDate(
  date: string | null,
  groupId: number,
  playlistId: number,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const access = await authorizeGroup(gate.user, groupId, "manage");
  if (!access.ok) return { success: false, error: access.error };
  const group = access.group;

  try {
    if (!group.members || group.members.length === 0) {
      return { success: false, error: "No members found in the group" };
    }

    const memberIds = group.members.map((m) => m.id);

    // Paginate to handle groups larger than Strapi's maxLimit
    const pageSize = 100;
    let page = 1;
    let allExistingDueDates: ExistingDueDate[] = [];

    while (true) {
      const dueDatePage = await fetchAPI<ExistingDueDate[]>("/due-dates", {
        urlParams: {
          filters: {
            authorized_user: { id: { $in: memberIds } },
            playlist: { id: { $eq: playlistId } },
            group: { id: { $eq: group.id } },
          },
          fields: ["id", "documentId", "dueDate"],
          populate: { authorized_user: { fields: ["id"] } },
          pagination: { pageSize, page },
        },
      });

      if (!dueDatePage || dueDatePage.length === 0) break;
      allExistingDueDates = allExistingDueDates.concat(dueDatePage);
      if (dueDatePage.length < pageSize) break;
      page++;
    }

    const existingMap = new Map(
      allExistingDueDates.map(
        (dd) =>
          [
            dd.authorized_user?.id,
            { id: dd.id, documentId: dd.documentId },
          ] as const,
      ),
    );

    const dueDatePromises = group.members.map(async (member) => {
      const existing = existingMap.get(member.id);

      if (existing) {
        const response = await fetch(
          await strapiEntryUrl("due-dates", existing),
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
              ...STRAPI_RESPONSE_FORMAT_HEADER,
            },
            body: JSON.stringify({
              data: {
                dueDate: date,
              },
            }),
          },
        );

        if (!response.ok) {
          console.error(
            `Failed to update due date for user ${member.id}:`,
            await response.text(),
          );
          return false;
        }
      } else {
        let relations: Awaited<ReturnType<typeof resolveDueDateRelations>>;
        try {
          relations = await resolveDueDateRelations(member, group, "playlist", {
            id: playlistId,
          });
        } catch (error) {
          if (!(error instanceof StrapiEntryNotFoundError)) throw error;
          console.error(`Failed to add due date for user ${member.id}:`, error);
          return false;
        }

        const response = await fetch(`${STRAPI_API_URL}/api/due-dates`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          body: JSON.stringify({
            data: {
              dueDate: date,
              ...relations,
            },
          }),
        });

        if (!response.ok) {
          console.error(
            `Failed to add due date for user ${member.id}:`,
            await response.text(),
          );
          return false;
        }
      }

      return true;
    });

    const results = await Promise.all(dueDatePromises);

    const anySuccessful = results.some((result) => result === true);
    const allSuccessful = results.every((result) => result === true);

    // Revalidate if ANY writes succeeded, even if some failed
    if (anySuccessful) {
      revalidateTag(CACHE_TAGS.allDueDates);
    }

    if (!allSuccessful) {
      return {
        success: false,
        error: "Failed to process due dates for some users",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("Error processing playlist due dates:", error);
    return { success: false, error: "Failed to process request" };
  }
}

/** The group's due date for one droplet or playlist. Group people only. */
export async function getGroupDueDate(
  item: Droplet | Playlist,
  groupId: number,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  const access = await authorizeGroup(gate.user, groupId, "read");
  if (!access.ok) return { success: false, error: access.error };

  try {
    const dueDates = await fetchAPI<DueDate[]>(`/due-dates`, {
      urlParams: {
        filters: {
          group: {
            id: { $eq: groupId },
          },
          ...("type" in item
            ? {
                droplet: { id: { $eq: item.id } },
              }
            : {
                playlist: { id: { $eq: item.id } },
              }),
        },
        // Only the first row is read; without this Strapi sends 25 (ODY-720).
        pagination: { pageSize: 1 },
      },
    });

    return dueDates[0];
  } catch (error) {
    console.error("Error getting due date:", error);
    return { success: false, error };
  }
}

/**
 * The earliest due date the group page still shows: two days before today's
 * UTC midnight. A tile shows "Late!" until the day after the date in the
 * viewer's time zone, and the extra day covers UTC-12 to UTC+14. The value
 * changes once a day, so the cached request is reused until then.
 */
function recentDueDateCutoff(now = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 2),
  ).toISOString();
}

const DUE_DATE_ITEM_POPULATE = {
  droplet: {
    fields: ["id", "name", "slug"],
  },
  playlist: {
    fields: ["id", "name", "slug"],
  },
};

/**
 * A group's due dates from two days ago on, oldest first, from every page
 * (ODY-626). There is one row per member per item, so a class passes a page
 * quickly, and older rows used to push the upcoming ones off the page. The
 * group page only shows upcoming dates and the day-after "Late!" badge.
 */
export async function getGroupDueDates(groupId: number): Promise<DueDate[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  const access = await authorizeGroup(gate.user, groupId, "read");
  if (!access.ok) return [];

  return fetchAllPages<DueDate>("/due-dates", {
    urlParams: {
      sort: ["dueDate:asc"],
      filters: {
        $and: [
          { group: { id: { $eq: groupId } } },
          { dueDate: { $gte: recentDueDateCutoff() } },
        ],
      },
      populate: DUE_DATE_ITEM_POPULATE,
      fields: ["dueDate"],
    },
    next: { tags: [CACHE_TAGS.allDueDates], revalidate: 900 },
  });
}

/**
 * All of the signed-in user's due dates, oldest first, from every page
 * (ODY-626). The user comes from the session; signed out gets none. With
 * `groupId`, only that group's (a student's group timeline, ODY-1011).
 */
export async function getUserDueDates({
  sort = ["dueDate:asc"],
  fields,
  groupId,
}: Pick<StrapiRequestParams, "sort" | "fields"> & {
  groupId?: number;
} = {}): Promise<DueDate[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];

  return fetchAllPages<DueDate>("/due-dates", {
    urlParams: {
      sort,
      filters: {
        $and: [
          { authorized_user: { id: { $eq: gate.user.id } } },
          ...(groupId ? [{ group: { id: { $eq: groupId } } }] : []),
        ],
      },
      populate: {
        ...DUE_DATE_ITEM_POPULATE,
        group: { fields: ["id", "groupName", "slug"] },
      },
      fields: [...(fields || []), "dueDate"],
    },
    next: { tags: [CACHE_TAGS.allDueDates], revalidate: 900 },
  });
}

/**
 * Deletes a group. Only its creator, admins and managers (or a System Admin)
 * can. Deletes the group the check loaded, never a client documentId.
 */
export async function deleteGroup(id: number) {
  return withAuth([], async (user) => {
    try {
      const access = await authorizeGroup(user, id, "manage");
      if (!access.ok) return { ok: false, error: access.error, data: null };

      const url = await strapiEntryUrl("groups", access.group);

      const response = await fetch(url, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      });

      const body = await readJsonOrNull(response);

      if (!response.ok) {
        return { ok: false, error: "Failed to delete group.", data: null };
      }

      revalidateTag(CACHE_TAGS.authors);
      revalidateTag(CACHE_TAGS.allGroups);
      revalidateTag(CACHE_TAGS.allDueDates);
      revalidateTag(CACHE_TAGS.allUserDashboards);
      return { ok: true, error: null, data: body?.data ?? null };
    } catch (err) {
      console.error(err);
      return {
        ok: false,
        error: "Database Error: Failed to Delete Group.",
        data: null,
      };
    }
  });
}

export async function archiveGroup(group: Group, archiveState: boolean) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };

  try {
    // `group` comes from the caller, so look it up by its numeric id only.
    const access = await authorizeGroup(gate.user, group.id, "manage");
    if (!access.ok) return { success: false, error: access.error };
    const fullGroup = access.group;

    const data: { isArchived: boolean; users_archived?: { set: string[] } } = {
      isArchived: archiveState,
    };
    // "Unarchive for all members" is a full reset: it also clears every
    // personal archive, so the group comes back for everyone. (R2)
    if (archiveState === false) {
      data.users_archived = { set: [] };
    }

    // Write to the group that was just fetched and authorized against, never
    // to a caller-supplied documentId.
    const response = await fetch(await strapiEntryUrl("groups", fullGroup), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({ data }),
    });

    if (!response.ok) {
      console.error("Archive group error:", await response.text());
      throw new Error("Failed to archive group");
    }

    revalidateTag(CACHE_TAGS.allGroups);
    revalidateTag(CACHE_TAGS.allDueDates);
    revalidateTag(CACHE_TAGS.allUserDashboards);
    return { success: true };
  } catch (error) {
    console.error("Error archiving group:", error);
    return { success: false, error: "Failed to archive group" };
  }
}

/**
 * Archives or unarchives a group for the calling user only, by connecting
 * or disconnecting them from `users_archived`. Identity comes from the
 * session (never a client-supplied id). Refuses if the caller has no role
 * in the group at all.
 *
 * This is a partial relation update (connect/disconnect), so it never
 * touches other members' rows and has no read-modify-write race.
 */
export async function setGroupArchivedForMe(
  groupId: number,
  archived: boolean,
): Promise<{ success: boolean; error?: string }> {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = SetGroupArchivedForMeSchema.safeParse({ groupId, archived });
  if (!parsed.success) {
    return { success: false, error: "invalid input" };
  }

  try {
    const fullGroup = await fetchAPI<Group>(
      `/groups/${await resolveDocumentId("groups", groupId)}`,
      {
        urlParams: {
          populate: {
            creator: { fields: ["id"] },
            admins: { fields: ["id"] },
            managers: { fields: ["id"] },
            members: { fields: ["id"] },
          },
        },
        next: { tags: [CACHE_TAGS.allGroups], revalidate: 0 },
      },
    );

    const isParticipant =
      fullGroup.creator?.id === gate.user.id ||
      fullGroup.admins?.some((a) => a.id === gate.user.id) ||
      fullGroup.managers?.some((m) => m.id === gate.user.id) ||
      fullGroup.members?.some((m) => m.id === gate.user.id);
    if (!isParticipant) {
      return { success: false, error: "forbidden" };
    }

    const userDocumentId = await resolveDocumentId(
      "authorized-users",
      gate.user,
    );
    const response = await fetch(await strapiEntryUrl("groups", fullGroup), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          users_archived: {
            [archived ? "connect" : "disconnect"]: [userDocumentId],
          },
        },
      }),
    });

    if (!response.ok) {
      return { success: false, error: "Failed to update archive state" };
    }

    revalidateTag(CACHE_TAGS.allGroups);
    return { success: true };
  } catch (error) {
    console.error("Error updating personal archive state:", error);
    return { success: false, error: "Failed to update archive state" };
  }
}
