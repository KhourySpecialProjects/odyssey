"use server";
import {
  fetchAPI,
  flattenAttributes,
  STRAPI_RESPONSE_FORMAT_HEADER,
} from "@/lib/utils";
import { AuthorizedUser, Friendship } from "@/types";
import { revalidateTag } from "next/cache";
import { requireRole } from "@/lib/auth/require-role";
import { assertOwner, type AuthUser } from "@/lib/auth/guards";
import { canViewProfile } from "@/lib/auth/profile-access";
import { CACHE_TAGS } from "../cache-tags";
import qs from "qs";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
} from "../strapi-document-id";

const NEXT_PUBLIC_STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

type Denied = { success: false; error: "unauthenticated" | "forbidden" };

/**
 * Friend and block actions act for the caller only. `userId` is the id the
 * client says it acts for; it must be the caller's own. No role bypasses it:
 * not even a System Admin edits someone else's friends or block list.
 */
function notSelf(user: AuthUser, userId: number): Denied | null {
  const self = assertOwner(userId, user, { bypassRoles: [] });
  return self.ok ? null : toDenied(self.error);
}

function toDenied(error: Denied["error"]): Denied {
  return { success: false, error };
}

/**
 * Your own friends, or those of a profile you may see (a public profile, or
 * any profile for a System Admin). The blocked lists used to hide friends come
 * from Strapi, not from the caller's argument.
 */
export async function fetchFriends(
  authorizedUser: Pick<AuthorizedUser, "id">,
): Promise<AuthorizedUser[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  const target = await canViewProfile(gate.user, authorizedUser.id);
  if (!target) return [];
  try {
    let page = 1;
    const pageSize = 250;
    let allFriendsConcat: Friendship[] = [];

    while (true) {
      const query = qs.stringify({
        filters: {
          authorized_users: {
            id: {
              $eq: authorizedUser.id,
            },
          },
        },
        populate: {
          authorized_users: {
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
        },
        sort: ["authorized_users.lastName:asc"],
        pagination: {
          pageSize,
          page,
        },
      });

      const response = await fetch(
        NEXT_PUBLIC_STRAPI_API_URL + "/api/friendships?" + query,
        {
          headers: {
            Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          next: {
            tags: [CACHE_TAGS.friendships(authorizedUser.id)],
            revalidate: 900,
          },
        },
      );
      const data = await response.json();
      const friendships = flattenAttributes(data.data);
      allFriendsConcat = allFriendsConcat.concat(friendships);

      // If we got fewer than pageSize, we reached the end
      if (friendships.length < pageSize) break;

      page++; // fetch next page
    }

    const allFriends = allFriendsConcat.flatMap((friendship: Friendship) =>
      friendship.authorized_users.filter(
        (friend) =>
          friend.id !== authorizedUser.id &&
          !target.was_blocked.some(
            (blockedUser) => blockedUser.id === friend.id,
          ) &&
          !target.blocked.some((blockedUser) => blockedUser.id === friend.id),
      ),
    );
    return Array.from(
      new Map<number, AuthorizedUser>(
        allFriends.map((friend: AuthorizedUser) => [friend.id, friend]),
      ).values(),
    );
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch friends data.");
  }
}

export async function getSentRequestIds(
  requester: Pick<AuthorizedUser, "id">,
): Promise<number[]> {
  const gate = await requireRole([]);
  if (!gate.ok || notSelf(gate.user, requester.id)) return [];
  try {
    let page = 1;
    const pageSize = 250;
    let allSent: AuthorizedUser[] = [];

    while (true) {
      const query = qs.stringify({
        filters: {
          received_requests: {
            id: {
              $eq: requester.id,
            },
          },
        },
        pagination: {
          pageSize,
          page,
        },
        fields: ["id"],
      });

      const response = await fetch(
        NEXT_PUBLIC_STRAPI_API_URL + "/api/authorized-users?" + query,
        {
          headers: {
            Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          next: {
            tags: [CACHE_TAGS.friendships(requester.id)],
            revalidate: 900,
          },
        },
      );
      const data = await response.json();
      const friendships: AuthorizedUser[] = flattenAttributes(data.data);

      allSent = allSent.concat(friendships);

      // If we got fewer than pageSize, we reached the end
      if (friendships.length < pageSize) break;

      page++; // fetch next page
    }
    return allSent.map((user) => user.id);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch friends data.");
  }
}

export async function acceptFriendRequest(userId: number, requestId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, userId);
  if (denied) return denied;
  try {
    // Only a request someone sent to the caller can be accepted.
    const pending = await fetchAPI<{ id: number }[]>("/authorized-users", {
      urlParams: {
        filters: {
          id: { $eq: gate.user.id },
          received_requests: { id: { $eq: requestId } },
        },
        fields: ["id"],
        pagination: { pageSize: 1, page: 1 },
      },
      cache: "no-store",
    });
    if (pending.length === 0) return toDenied("forbidden");

    // Relation values are documentIds; a missing user throws and lands in the
    // catch below like any other failed step.
    const [requestDocumentId, userDocumentId] = await resolveDocumentIds(
      "authorized-users",
      [requestId, userId],
    );
    const friendshipResponse = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/friendships",
      {
        method: "POST",
        body: JSON.stringify({
          data: {
            authorized_users: [requestDocumentId, userDocumentId],
          },
        }),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    if (!friendshipResponse.ok) {
      console.error("Friendship Response:", await friendshipResponse.text());
      throw new Error("Failed to create friendship");
    }
    const deleteResponse = await fetch(
      await strapiEntryUrl("authorized-users", userDocumentId),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            received_requests: {
              disconnect: [requestDocumentId],
            },
          },
        }),
      },
    );

    if (!deleteResponse.ok) {
      console.error("Delete Response:", await deleteResponse.text());
      throw new Error("Failed to delete friend request");
    }
    revalidateTag(CACHE_TAGS.friendships(userId));
    revalidateTag(CACHE_TAGS.friendships(requestId));
    revalidateTag(CACHE_TAGS.userSocial(userId));
    revalidateTag(CACHE_TAGS.userSocial(requestId));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function sendFriendRequest(
  requester: Pick<AuthorizedUser, "id">,
  requestee: Pick<AuthorizedUser, "id">,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, requester.id);
  if (denied) return denied;
  if (requestee.id === gate.user.id) return toDenied("forbidden");
  try {
    // Both users come from the caller, so address them by numeric id only.
    const sentToResponse = await fetch(
      await strapiEntryUrl("authorized-users", requestee.id),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            received_requests: {
              connect: [
                await resolveDocumentId("authorized-users", requester.id),
              ],
            },
          },
        }),
      },
    );

    if (!sentToResponse.ok) {
      console.error("Send Response:", await sentToResponse.text());
      throw new Error("Failed to send friend request");
    }

    // Add requestee to requester's sent_requests
    const sentFromResponse = await fetch(
      await strapiEntryUrl("authorized-users", requester.id),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            sent_requests: {
              connect: [
                await resolveDocumentId("authorized-users", requestee.id),
              ],
            },
          },
        }),
      },
    );

    if (!sentFromResponse.ok) {
      console.error("Sent Response:", await sentFromResponse.text());
      throw new Error("Failed to add to sent requests");
    }

    revalidateTag(CACHE_TAGS.friendships(requester.id));
    revalidateTag(CACHE_TAGS.friendships(requestee.id));
    revalidateTag(CACHE_TAGS.userSocial(requester.id));
    revalidateTag(CACHE_TAGS.userSocial(requestee.id));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function rejectFriendRequest(userId: number, requestId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, userId);
  if (denied) return denied;
  try {
    const deleteResponse = await fetch(
      await strapiEntryUrl("authorized-users", userId),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            received_requests: {
              disconnect: [
                await resolveDocumentId("authorized-users", requestId),
              ],
            },
          },
        }),
      },
    );

    if (!deleteResponse.ok) {
      console.error("Delete Response:", await deleteResponse.text());
      throw new Error("Failed to delete friend request");
    }

    revalidateTag(CACHE_TAGS.friendships(userId));
    revalidateTag(CACHE_TAGS.friendships(requestId));
    revalidateTag(CACHE_TAGS.userSocial(userId));
    revalidateTag(CACHE_TAGS.userSocial(requestId));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function cancelFriendRequest(userId: number, requestId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, userId);
  if (denied) return denied;
  try {
    const deleteResponse = await fetch(
      await strapiEntryUrl("authorized-users", userId),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            sent_requests: {
              disconnect: [
                await resolveDocumentId("authorized-users", requestId),
              ],
            },
          },
        }),
      },
    );

    if (!deleteResponse.ok) {
      console.error("Delete Response:", await deleteResponse.text());
      throw new Error("Failed to delete friend request");
    }
    revalidateTag(CACHE_TAGS.friendships(userId));
    revalidateTag(CACHE_TAGS.friendships(requestId));
    revalidateTag(CACHE_TAGS.userSocial(userId));
    revalidateTag(CACHE_TAGS.userSocial(requestId));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function unblockUser(userId: number, requestId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, userId);
  if (denied) return denied;
  try {
    const deleteResponse = await fetch(
      await strapiEntryUrl("authorized-users", userId),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            blocked: {
              disconnect: [
                await resolveDocumentId("authorized-users", requestId),
              ],
            },
          },
        }),
      },
    );

    if (!deleteResponse.ok) {
      console.error("Delete Response:", await deleteResponse.text());
      throw new Error("Failed to unblock user");
    }
    revalidateTag(CACHE_TAGS.friendships(userId));
    revalidateTag(CACHE_TAGS.friendships(requestId));
    revalidateTag(CACHE_TAGS.userSocial(userId));
    revalidateTag(CACHE_TAGS.userSocial(requestId));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function BlockUser(userId: number, requestId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, userId);
  if (denied) return denied;
  if (requestId === gate.user.id) return toDenied("forbidden");
  try {
    const deleteResponse = await fetch(
      await strapiEntryUrl("authorized-users", userId),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            blocked: {
              connect: [await resolveDocumentId("authorized-users", requestId)],
            },
          },
        }),
      },
    );

    if (!deleteResponse.ok) {
      console.error("Delete Response:", await deleteResponse.text());
      throw new Error("Failed to block user");
    }
    revalidateTag(CACHE_TAGS.friendships(userId));
    revalidateTag(CACHE_TAGS.friendships(requestId));
    revalidateTag(CACHE_TAGS.userSocial(userId));
    revalidateTag(CACHE_TAGS.userSocial(requestId));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

export async function removeFriend(userId: number, friendId: number) {
  const gate = await requireRole([]);
  if (!gate.ok) return toDenied(gate.error);
  const denied = notSelf(gate.user, userId);
  if (denied) return denied;
  const token = process.env.STRAPI_ACCESS_TOKEN;
  try {
    const query = qs.stringify({
      filters: {
        $and: [
          {
            authorized_users: {
              id: {
                $eq: userId,
              },
            },
          },
          {
            authorized_users: {
              id: {
                $eq: friendId,
              },
            },
          },
        ],
      },
    });

    const findResponse = await fetch(
      `${NEXT_PUBLIC_STRAPI_API_URL}/api/friendships?${query}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    const data = await findResponse.json();
    const friendship = data.data[0];

    if (!friendship) {
      console.error("friendship not found");
      throw new Error("Friendship not found");
    }

    const deleteResponse = await fetch(
      await strapiEntryUrl("friendships", friendship),
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

    if (!deleteResponse.ok) {
      console.error("Delete Response:", await deleteResponse.text());
      throw new Error("Failed to delete friendship");
    }
    revalidateTag(CACHE_TAGS.friendships(userId));
    revalidateTag(CACHE_TAGS.friendships(friendId));
    revalidateTag(CACHE_TAGS.userSocial(userId));
    revalidateTag(CACHE_TAGS.userSocial(friendId));
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}

async function fetchFriendshipsById(userId: number): Promise<Friendship[]> {
  try {
    // Same query and cache tag as before, but every page, not the first 250 (ODY-720).
    return await fetchFriendshipsByUserIds([userId]);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch friendships");
  }
}

/**
 * Batch-fetches all friendships where any of the given user IDs is a member.
 * Paginates automatically for large friend networks.
 */
async function fetchFriendshipsByUserIds(
  userIds: number[],
): Promise<Friendship[]> {
  if (userIds.length === 0) return [];

  const pageSize = 250;
  let page = 1;
  let allFriendships: Friendship[] = [];

  while (true) {
    const query = qs.stringify({
      filters: {
        authorized_users: {
          id: { $in: userIds },
        },
      },
      populate: {
        authorized_users: {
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
            received_requests: { fields: ["id"] },
          },
        },
      },
      pagination: { pageSize, page },
    });

    const response = await fetch(
      NEXT_PUBLIC_STRAPI_API_URL + "/api/friendships?" + query,
      {
        headers: {
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        next: {
          tags: userIds.map((id) => CACHE_TAGS.friendships(id)),
          revalidate: 900,
        },
      },
    );
    const data = await response.json();
    const friendships = flattenAttributes(data.data);

    if (!friendships || friendships.length === 0) break;

    allFriendships = allFriendships.concat(friendships);

    if (friendships.length < pageSize) break;
    page++;
  }

  return allFriendships;
}

export async function fetchSuggestionsById(
  userId: number,
): Promise<AuthorizedUser[]> {
  const gate = await requireRole([]);
  if (!gate.ok || notSelf(gate.user, userId)) return [];
  try {
    const userFriendships = await fetchFriendshipsById(userId);

    const directFriends = userFriendships.flatMap((friendship) =>
      friendship.authorized_users.filter(
        (user) =>
          user.id !== userId &&
          !user.blocked.some(
            (blockedUser: AuthorizedUser) =>
              blockedUser.id === userId &&
              !user.was_blocked.some(
                (blockedUser: AuthorizedUser) => blockedUser.id === userId,
              ),
          ),
      ),
    );

    const friendIds = directFriends.map((f) => f.id);
    const directFriendIdSet = new Set(friendIds);

    const allFriendFriendships = await fetchFriendshipsByUserIds(friendIds);

    const friendsOfFriends = allFriendFriendships
      .flatMap((friendship) =>
        friendship.authorized_users.filter(
          (user) =>
            user.id !== userId &&
            !directFriendIdSet.has(user.id) &&
            !user.was_blocked.some(
              (blockedUser: AuthorizedUser) => blockedUser.id === userId,
            ) &&
            !user.received_requests.some(
              (otherUser: AuthorizedUser) => otherUser.id === userId,
            ),
        ),
      )
      .sort((a, b) => a.lastName?.localeCompare(b.lastName));

    const uniqueFriendsOfFriends = Array.from(
      new Map(friendsOfFriends.map((user) => [user.id, user])).values(),
    );

    return uniqueFriendsOfFriends;
  } catch (error) {
    console.error("Error in fetchSuggestionsById:", error);
    throw new Error("Failed to fetch friend suggestions");
  }
}
