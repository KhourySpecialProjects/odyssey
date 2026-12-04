"use server";

import { Announcement, AuthorizedUser, Droplet, Friendship } from "@/types";
import qs from "qs";
import {
  flattenAttributes,
  fetchAPI,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "../utils";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import { requireRole } from "@/lib/auth/require-role";
import { canViewProfile } from "@/lib/auth/profile-access";
import { assertOwner, type AuthUser } from "@/lib/auth/guards";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import {
  createSystemAnnouncement,
  WELCOME_ANNOUNCEMENTS,
} from "@/lib/system-announcement";
import {
  earliestDue,
  reminderHeadline,
  reminderProgress,
} from "@/lib/reminder-progress";
import { templateState } from "@/lib/reminder-rules";
import {
  FILTER_VALUES,
  toFeedRoles,
} from "@/components/feed/feed-filter-params";
import { getAuthorizedUserByEmail } from "./authorized-user";
import { getCachedUserSocial } from "./cached";
import { resolveDocumentId } from "../strapi-document-id";
import { writeAnnouncementRead } from "../announcement-reads";
import { writeReminderState } from "@/lib/reminders";

const NEXT_PUBLIC_STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

const REVIEW_TYPES = ["review_feedback", "review_published"];

export type FeedPage = {
  data: Announcement[];
  pagination: {
    page: number;
    pageSize: number;
    pageCount: number;
    total: number;
  };
};

function friendIdsOf(
  userId: number,
  friendships: Friendship[] | undefined,
): number[] {
  return (friendships || [])
    .flatMap((f) =>
      (f.authorized_users || [])
        .filter((u) => u.id !== userId)
        .map((u) => u.id),
    )
    .filter((id, i, arr) => arr.indexOf(id) === i);
}

/**
 * Which announcements the viewer's feed includes, as a Strapi `$or` filter.
 * Shared by the feed, the nav count and the read/unread check, so a user can
 * mark read exactly the cards they can see.
 *
 * Pre-computes the IDs needed using fast, minimal queries run in parallel, so
 * the announcements query needs only simple $in filters, not nested joins.
 */
async function buildVisibilityFilters(
  userId: number,
  email: string,
): Promise<Record<string, unknown>[]> {
  // Fetch group IDs, playlist IDs, enrolled droplet IDs, and friend IDs in
  // parallel. Friends come from the social graph the activity layout already
  // reads (request-deduped there; a Data Cache hit from a Server Action).
  const [groupIds, playlistIds, enrolledDropletIds, friendIds] =
    await Promise.all([
      fetchAPI<{ id: number }[]>("/groups", {
        urlParams: {
          filters: {
            $or: [
              { creator: { id: { $eq: userId } } },
              { admins: { id: { $eq: userId } } },
              { managers: { id: { $eq: userId } } },
              { members: { id: { $eq: userId } } },
            ],
          },
          fields: ["id"],
          pagination: { pageSize: 250, page: 1 },
        },
        next: { tags: [CACHE_TAGS.allGroups], revalidate: 900 },
      }).then((groups) => groups.map((g) => g.id)),
      fetchAPI<{ id: number }[]>("/playlists", {
        urlParams: {
          filters: {
            authorized_users: { id: { $eq: userId } },
          },
          fields: ["id"],
          pagination: { pageSize: 250, page: 1 },
        },
        next: { tags: [CACHE_TAGS.playlists], revalidate: 900 },
      }).then((playlists) => playlists.map((p) => p.id)),
      fetchAPI<{ id: number; droplet?: { id: number } }[]>("/enrollments", {
        urlParams: {
          filters: {
            authorizedUser: { id: { $eq: userId } },
          },
          fields: ["id"],
          populate: { droplet: { fields: ["id"] } },
          pagination: { pageSize: 250, page: 1 },
        },
        next: {
          tags: [CACHE_TAGS.enrollments(userId), CACHE_TAGS.allEnrollments],
          revalidate: 900,
        },
      }).then((enrollments) =>
        enrollments
          .map((e) => e.droplet?.id)
          .filter((id): id is number => id != null),
      ),
      getCachedUserSocial(email).then((social) =>
        friendIdsOf(userId, social?.friendships),
      ),
    ]);

  const orFilters: Record<string, unknown>[] = [];

  if (groupIds.length > 0) {
    orFilters.push({
      group: { id: { $in: groupIds } },
      type: { $ne: "reminder" },
    });
  }
  if (playlistIds.length > 0) {
    orFilters.push({
      playlist: { id: { $in: playlistIds } },
      type: { $ne: "reminder" },
    });
  }
  if (friendIds.length > 0) {
    orFilters.push({
      type: "friend",
      authorized_user: { id: { $in: friendIds } },
    });
    orFilters.push({
      type: "kudos",
      authorized_user: { id: { $in: friendIds } },
    });
  }
  if (enrolledDropletIds.length > 0) {
    orFilters.push({
      type: "droplet",
      droplet: { id: { $in: enrolledDropletIds } },
    });
  }
  // System announcements: global (no user) or targeted at this user
  orFilters.push({
    type: "system",
    $or: [
      { authorized_user: { id: { $null: true } } },
      { authorized_user: { id: { $eq: userId } } },
    ],
  });

  // Review outcomes reach only the recipient
  orFilters.push({
    type: { $in: REVIEW_TYPES },
    authorized_user: { id: { $eq: userId } },
  });

  // Reminders reach only their owner
  orFilters.push({
    type: "reminder",
    authorized_user: { id: { $eq: userId } },
  });
  return orFilters;
}

/**
 * The feed's query: visible rows in the viewer's own read state, of `types`.
 * Shared by the feed page and the nav count so the two can't drift.
 */
async function buildFeedQuery(
  userId: number,
  email: string,
  opts: { archived: boolean; types?: string[] },
) {
  const { archived, types } = opts;
  const orFilters = await buildVisibilityFilters(userId, email);
  // Read state is per user (announcement-reads), never the shared row. Strapi
  // drops the user's read rows for unreadBy, so the URL never grows with them.
  return {
    filters: {
      $and: [
        { $or: orFilters },
        ...(archived
          ? [{ reads: { authorized_user: { id: { $eq: userId } } } }]
          : []),
        // Review outcomes have no pill, so any pill selection keeps them
        ...(types?.length
          ? [{ type: { $in: [...types, ...REVIEW_TYPES] } }]
          : []),
      ],
    },
    ...(archived ? {} : { unreadBy: userId }),
  };
}

/**
 * The signed-in user's feed. Callable from the client as a Server Action, so
 * the viewer always comes from the session — never from arguments.
 *
 * Pre-computes the IDs needed for the feed query using fast, minimal queries
 * run in parallel, then queries announcements with simple $in filters
 * instead of deep nested relation joins.
 */
export async function fetchAnnouncements(
  page?: number,
  roles?: string[],
  options?: { archived?: boolean },
): Promise<FeedPage> {
  const archived = options?.archived ?? false;
  const gate = await requireRole([]);
  if (!gate.ok) {
    throw new Error("Not authenticated");
  }
  const { id: userId, email } = gate.user;
  // Arguments arrive from the client unchecked.
  const pageNumber =
    typeof page === "number" && Number.isInteger(page) && page > 0 ? page : 1;
  const types = Array.isArray(roles)
    ? roles.filter((r) => typeof r === "string")
    : undefined;
  try {
    const feedQuery = await buildFeedQuery(userId, email, {
      archived,
      types,
    });

    const query = qs.stringify({
      sort: ["firstCreated:desc"],
      fields: ["id", "type", "content", "firstCreated"],
      ...feedQuery,
      populate: {
        authorized_user: {
          fields: [
            "id",
            "email",
            "firstName",
            "lastName",
            "bio",
            "github",
            "linkedin",
            "profilePhoto",
            "isPublic",
            "website",
          ],
          populate: {
            blocked: { fields: ["id"] },
            was_blocked: { fields: ["id"] },
          },
        },
        kudosGiven: {
          fields: [
            "id",
            "email",
            "firstName",
            "lastName",
            "bio",
            "github",
            "linkedin",
            "profilePhoto",
            "website",
          ],
          populate: {
            blocked: { fields: ["id"] },
            was_blocked: { fields: ["id"] },
          },
        },
        playlist: {
          fields: ["id", "name", "slug", "description", "isPublic"],
          populate: {
            droplets: {
              fields: ["id", "name", "slug"],
              populate: {
                lessons: {
                  fields: ["id", "name", "slug"],
                },
              },
            },
          },
        },
        droplet: {
          fields: ["id", "name", "description", "slug"],
        },
        group: {
          fields: ["id", "groupName", "description", "slug"],
        },
      },
      pagination: {
        pageSize: 25,
        page: pageNumber,
      },
    });

    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        // Two-level: new announcements sweep the global tag; a user's own
        // read-state changes use userFeed(id).
        next: {
          tags: [CACHE_TAGS.announcements, CACHE_TAGS.userFeed(userId)],
          revalidate: 900,
        },
      },
    );
    if (!response.ok) {
      throw new Error(`Strapi returned ${response.status} for /announcements`);
    }
    const data = await response.json();
    const flattened = flattenAttributes(data.data);
    const rows: Announcement[] = Array.isArray(flattened) ? flattened : [];
    return {
      data: await attachReminderData(rows, userId, email),
      pagination: data.meta?.pagination ?? {
        page: 1,
        pageSize: 25,
        pageCount: 1,
        total: 0,
      },
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch announcement data.");
  }
}

type LessonRef = { id: number; name: string; slug: string; orderIndex: number };

/** Adds progress, Up next, due date and headline to the viewer's reminders. */
async function attachReminderData(
  rows: Announcement[],
  userId: number,
  email: string,
): Promise<Announcement[]> {
  const reminders = rows.filter((r) => r.type === "reminder");
  if (reminders.length === 0) return rows;
  const dropletIds = [
    ...new Set(reminders.map((r) => r.droplet?.id).filter((id) => id != null)),
  ] as number[];

  let enrollments: {
    droplet?: { id: number; lessons?: LessonRef[] };
    viewedLessons?: { id: number }[];
    lastProgressDate?: string | null;
    createdAt?: string;
  }[] = [];
  let dueRows: {
    dueDate: string;
    droplet?: { id: number };
    group?: { groupName?: string };
  }[] = [];
  let timeZone: string | null | undefined;
  try {
    [enrollments, dueRows, timeZone] = await Promise.all([
      fetchAPI<typeof enrollments>("/enrollments", {
        urlParams: {
          filters: {
            authorizedUser: { id: { $eq: userId } },
            droplet: { id: { $in: dropletIds } },
          },
          fields: ["id", "lastProgressDate", "createdAt"],
          populate: {
            viewedLessons: { fields: ["id"] },
            droplet: {
              fields: ["id"],
              populate: {
                lessons: { fields: ["id", "name", "slug", "orderIndex"] },
              },
            },
          },
          pagination: { pageSize: 250, page: 1 },
        },
        next: {
          tags: [CACHE_TAGS.enrollments(userId), CACHE_TAGS.droplets],
          revalidate: 900,
        },
      }),
      // Only rows with a droplet; playlist due dates are ignored for now
      fetchAPI<typeof dueRows>("/due-dates", {
        urlParams: {
          filters: {
            authorized_user: { id: { $eq: userId } },
            droplet: { id: { $in: dropletIds } },
            dueDate: { $notNull: true },
          },
          sort: ["dueDate:asc"],
          fields: ["dueDate"],
          populate: {
            droplet: { fields: ["id"] },
            group: { fields: ["groupName"] },
          },
          pagination: { pageSize: 250, page: 1 },
        },
        next: { tags: [CACHE_TAGS.allDueDates], revalidate: 900 },
      }),
      // A failed lookup falls back to Boston rather than failing the feed
      getAuthorizedUserByEmail<Pick<AuthorizedUser, "id" | "timeZone">>(email, {
        fields: ["id", "timeZone"],
      })
        .then((u) => u?.timeZone)
        .catch(() => null),
    ]);
  } catch (error) {
    // The cards still render, just without progress or a due date
    console.error("Error loading reminder progress:", error);
  }

  const now = new Date();

  return rows.map((row) => {
    if (row.type !== "reminder") return row;
    const name = row.droplet?.name ?? "this droplet";
    const enrollment = enrollments.find(
      (e) => e.droplet?.id === row.droplet?.id,
    );
    const computed = enrollment
      ? reminderProgress(
          enrollment.droplet?.lessons ?? [],
          (enrollment.viewedLessons ?? []).map((l) => l.id),
        )
      : { progress: null, nextLesson: null, started: false };
    const due = earliestDue(
      dueRows.filter((d) => d.droplet?.id === row.droplet?.id),
    );
    const headline = reminderHeadline(
      name,
      templateState(
        {
          progress: computed.progress,
          started: computed.started,
          idleFrom:
            enrollment?.lastProgressDate ?? enrollment?.createdAt ?? null,
          dueDate: due?.dueDate ?? null,
          enrolledAt: enrollment?.createdAt ?? null,
        },
        now,
        timeZone,
      ),
    );
    return {
      ...row,
      reminder: {
        ...computed,
        headline,
        ...due,
      },
    };
  });
}

/** Posts one announcement row. Callers have already checked the actor. */
async function postAnnouncement(data: Record<string, unknown>) {
  const response = await fetch(
    NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements",
    {
      method: "POST",
      body: JSON.stringify({
        data: { ...data, firstCreated: new Date().toISOString() },
      }),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    },
  );
  if (!response.ok) {
    console.error("Response:", await response.text());
    throw new Error("Failed to create announcement");
  }
  revalidateTag(CACHE_TAGS.announcements);
}

/**
 * "<you> has completed <droplet>" for the signed-in user's friends. The
 * author is the caller and the droplet's name comes from Strapi, so neither
 * can be set from the browser.
 */
export async function createFriendAnnouncement(droplet: Pick<Droplet, "id">) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  try {
    const [row] = await fetchAPI<{ name: string }[]>("/droplets", {
      urlParams: {
        filters: { id: { $eq: droplet.id } },
        fields: ["id", "name"],
        pagination: { pageSize: 1, page: 1 },
      },
      cache: "no-store",
    });
    if (!row) return { success: false, error: "forbidden" };
    const [me] = await fetchAPI<
      Pick<AuthorizedUser, "firstName" | "lastName">[]
    >("/authorized-users", {
      urlParams: {
        filters: { id: { $eq: gate.user.id } },
        fields: ["id", "firstName", "lastName"],
        pagination: { pageSize: 1, page: 1 },
      },
      cache: "no-store",
    });
    const who = me?.firstName
      ? `${me.firstName} ${me.lastName}`
      : gate.user.email;
    await postAnnouncement({
      authorized_user: await resolveDocumentId(
        "authorized-users",
        gate.user.id,
      ),
      content: `${who} has completed ${row.name}.`,
      droplet: await resolveDocumentId("droplets", droplet.id),
      type: "friend",
    });
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

type UpdateKind = {
  collection: "playlists" | "groups" | "droplets";
  relation: "playlist" | "group" | "droplet";
  nameField: "name" | "groupName";
  /** Relations whose members may announce an update to this record. */
  ownerRelations: string[];
  bypassRoles: AuthorizedUserRoleTitle[];
  suffix: string;
};

const UPDATE_KINDS = {
  playlist: {
    collection: "playlists",
    relation: "playlist",
    nameField: "name",
    ownerRelations: ["authorized_users"],
    bypassRoles: [AuthorizedUserRoleTitle.SysAdmin],
    suffix: "playlist",
  },
  group: {
    collection: "groups",
    relation: "group",
    nameField: "groupName",
    ownerRelations: ["creator", "admins", "managers"],
    bypassRoles: [AuthorizedUserRoleTitle.SysAdmin],
    suffix: "group",
  },
  droplet: {
    collection: "droplets",
    relation: "droplet",
    nameField: "name",
    ownerRelations: ["authorized_users"],
    bypassRoles: [
      AuthorizedUserRoleTitle.SysAdmin,
      AuthorizedUserRoleTitle.ContentEditor,
    ],
    suffix: "droplet",
  },
} satisfies Record<string, UpdateKind>;

/**
 * "<name> has been updated" for a playlist, group or droplet. Only people who
 * own the record may announce it, and the name comes from Strapi.
 */
async function announceUpdate(
  kind: keyof typeof UPDATE_KINDS,
  id: number,
  user: AuthUser,
) {
  const spec: UpdateKind = UPDATE_KINDS[kind];
  try {
    const [row] = await fetchAPI<Record<string, unknown>[]>(
      `/${spec.collection}`,
      {
        urlParams: {
          filters: { id: { $eq: id } },
          fields: ["id", spec.nameField],
          populate: Object.fromEntries(
            spec.ownerRelations.map((r) => [r, { fields: ["id"] }]),
          ),
          pagination: { pageSize: 1, page: 1 },
        },
        cache: "no-store",
      },
    );
    if (!row) return { success: false, error: "forbidden" };
    const ownerIds = spec.ownerRelations.flatMap((r) => {
      const v = row[r] as { id: number } | { id: number }[] | null | undefined;
      return Array.isArray(v) ? v.map((u) => u.id) : v ? [v.id] : [];
    });
    const owner = assertOwner(ownerIds, user, {
      bypassRoles: spec.bypassRoles,
    });
    if (!owner.ok) return { success: false, error: owner.error };
    await postAnnouncement({
      [spec.relation]: await resolveDocumentId(spec.collection, id),
      content: `${row[spec.nameField]} has been updated. Click to view this ${spec.suffix}!`,
      type: spec.relation,
    });
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function createPlaylistAnnouncement(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  return announceUpdate("playlist", id, gate.user);
}

export async function createGroupAnnouncement(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  return announceUpdate("group", id, gate.user);
}

export async function createDropletAnnouncement(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  return announceUpdate("droplet", id, gate.user);
}

/**
 * The two welcome cards for the signed-in user, nobody else. The text is
 * fixed here: system announcements are never written from client input
 * (`createSystemAnnouncement` lives in a server-only module).
 */
export async function createWelcomeAnnouncements() {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  let result: { success: boolean; error?: unknown } = { success: true };
  for (const content of WELCOME_ANNOUNCEMENTS) {
    const r = await createSystemAnnouncement(content, gate.user.id);
    if (!r.success) result = r;
  }
  return result;
}

/**
 * Create a system announcement broadcast to ALL users.
 * Unlike createSystemAnnouncement (which targets a single user), this one
 * creates a record with authorized_user = null, which the feed query
 * treats as globally visible.
 *
 * Admin-only.
 */
export async function createSystemBroadcast(content: string) {
  // Gate first — don't leak existence/validation details to non-admins.
  const gate = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
  if (!gate.ok) {
    return { success: false, error: "Unauthorized" };
  }

  const trimmed = content.trim();
  if (!trimmed) {
    return { success: false, error: "Content is required" };
  }
  if (trimmed.length > 1000) {
    return { success: false, error: "Content is too long (max 1000 chars)" };
  }

  try {
    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements",
      {
        method: "POST",
        body: JSON.stringify({
          data: {
            content: trimmed,
            firstCreated: new Date().toISOString(),
            type: "system",
            // authorized_user intentionally omitted → null → broadcast
          },
        }),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    if (!response.ok) {
      console.error("createSystemBroadcast failed:", await response.text());
      return { success: false, error: "Failed to create broadcast" };
    }

    revalidateTag(CACHE_TAGS.announcements);
    return { success: true, error: null };
  } catch (error) {
    console.error("Error creating broadcast:", error);
    return { success: false, error: "Unexpected error" };
  }
}

/**
 * Mark an announcement as read for the signed-in user only: adds a row to
 * announcement-reads, so it leaves their Unread feed and shows in Read.
 * Idempotent: an already-read announcement is left as it is.
 */
export async function markAnnouncementRead(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  return setReadState(id, true, gate.user);
}

/**
 * Mark an announcement as unread for the signed-in user only: removes their
 * read rows so it shows in the Unread feed again. A reminder also loses its
 * snooze and mute.
 */
export async function markAnnouncementUnread(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  return setReadState(id, false, gate.user);
}

async function setReadState(
  id: number,
  read: boolean,
  user: AuthUser,
): Promise<{ success: boolean; error?: string }> {
  try {
    const access = await assertAnnouncementVisible(id, user);
    if (!access.ok) return { success: false, error: access.error };

    if (!read && access.type === "reminder") {
      // An unread reminder never keeps a snooze or mute (ODY-980)
      await writeReminderState(
        { id, documentId: access.documentId },
        { read: false, reminderSnoozedUntil: null, reminderMutedUntil: null },
        access.userId,
      );
      return { success: true };
    }

    await writeAnnouncementRead(
      { id, documentId: access.documentId },
      access.userId,
      read,
    );

    // Read state is per user, so only this user's feed changes.
    revalidateTag(CACHE_TAGS.userFeed(access.userId));
    return { success: true };
  } catch (error) {
    console.error("Error changing announcement read state:", error);
    return {
      success: false,
      error: `Failed to mark as ${read ? "read" : "unread"}`,
    };
  }
}

/**
 * Confirms the announcement is in the signed-in user's feed, by the same
 * rules as fetchAnnouncements. Nobody can mark a card they cannot see, and
 * the viewer always comes from the session.
 */
async function assertAnnouncementVisible(
  id: number,
  user: AuthUser,
): Promise<
  | { ok: true; userId: number; documentId: string; type?: string }
  | { ok: false; error: string }
> {
  const userId = user.id;
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "Announcement not found" };
  }

  const orFilters = await buildVisibilityFilters(userId, user.email);
  // Filter the list endpoint by id: single-entry routes need a documentId, and
  // this needs no lookup.
  const [announcement] = await fetchAPI<
    { id: number; documentId?: string; type?: string }[]
  >("/announcements", {
    urlParams: {
      filters: { $and: [{ id: { $eq: id } }, { $or: orFilters }] },
      fields: ["id", "type"],
      pagination: { pageSize: 1, page: 1 },
    },
    cache: "no-store",
  });

  if (!announcement?.documentId) {
    return { ok: false, error: "Announcement not found" };
  }
  return {
    ok: true,
    userId,
    documentId: announcement.documentId,
    type: announcement.type,
  };
}

/**
 * The nav badge: unread rows of `roles` (default: the Unread tab's types).
 * Read state is per user, so it matches the Unread tab, broadcasts included.
 */
export async function getUnreadAnnouncementCount(
  roles?: string[],
): Promise<number | null> {
  try {
    const types = Array.isArray(roles) ? roles : toFeedRoles(FILTER_VALUES);
    // The shared filters treat no types as "all", but the tab shows nothing
    if (types.length === 0) return 0;
    const gate = await requireRole([]);
    if (!gate.ok) throw new Error("Not authenticated");
    const userId = gate.user.id;
    const feedQuery = await buildFeedQuery(userId, gate.user.email, {
      archived: false,
      types: types.filter((t) => typeof t === "string"),
    });
    const data = await fetchAPI<{ meta?: { pagination?: { total?: number } } }>(
      "/announcements",
      {
        urlParams: {
          ...feedQuery,
          fields: ["id"],
          pagination: { pageSize: 1, page: 1 },
        },
        next: {
          tags: [CACHE_TAGS.announcements, CACHE_TAGS.userFeed(userId)],
          revalidate: 900,
        },
        flattenResponse: false,
      },
    );
    return data.meta?.pagination?.total ?? 0;
  } catch (error) {
    console.error("Error fetching unread count:", error);
    // null = unknown, so callers keep what they show instead of hiding it
    return null;
  }
}

<<<<<<< HEAD
/** One announcement, only when it is in the signed-in user's feed. */
export async function fetchAnnouncementById(id: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return null;
  try {
    const orFilters = await buildVisibilityFilters(
      gate.user.id,
      gate.user.email,
    );
    const query = qs.stringify({
      sort: ["firstCreated:desc"],
      filters: {
        $and: [{ id: { $eq: id } }, { $or: orFilters }],
      },
      populate: {
        authorized_user: {
          fields: [
            "id",
            "email",
            "firstName",
            "lastName",
            "bio",
            "github",
            "linkedin",
            "profilePhoto",
            "website",
          ],
          populate: {
            blocked: {
              fields: ["id"],
            },
            was_blocked: {
              fields: ["id"],
            },
          },
        },
        playlist: {
          fields: ["id", "name", "slug", "description", "isPublic"],
          populate: {
            droplets: {
              fields: ["id", "name", "slug"],
              populate: {
                lessons: {
                  fields: ["id", "name", "slug"],
                },
              },
            },
          },
        },
        droplet: {
          fields: ["id", "name", "slug"],
        },
        group: {
          fields: ["id", "slug"],
        },
      },
      pagination: {
        pageSize: 1,
        page: 1,
      },
    });

    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: {
          tags: [CACHE_TAGS.announcements, CACHE_TAGS.userFeed(gate.user.id)],
          revalidate: 900,
        },
      },
    );
    const data = await response.json();
    return flattenAttributes(data.data);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch announcement data.");
  }
}

=======
>>>>>>> origin/develop
export async function fetchUserAnnouncements(
  userId: number,
  page?: number,
): Promise<Announcement[]> {
  // The profile's activity: yours, or a public profile's (admins see all).
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  if (!(await canViewProfile(gate.user, userId))) return [];
  try {
    const query = qs.stringify({
      sort: ["firstCreated:desc"],
      filters: {
        authorized_user: {
          id: { $eq: userId },
        },
        type: {
          $in: ["friend", "kudos", "droplet"],
        },
      },
      populate: {
        authorized_user: {
          fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
          populate: {
            blocked: { fields: ["id"] },
            was_blocked: { fields: ["id"] },
          },
        },
        kudosGiven: {
          fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
        },
        droplet: {
          fields: ["id", "name", "slug"],
        },
      },
      pagination: {
        pageSize: 10,
        page:
          typeof page === "number" && Number.isInteger(page) && page > 0
            ? page
            : 1,
      },
    });

    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: { tags: [CACHE_TAGS.announcements], revalidate: 900 },
      },
    );
    const data = await response.json();
    return flattenAttributes(data.data);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch user announcements.");
  }
}
