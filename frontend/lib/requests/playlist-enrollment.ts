"use server";

import { requireRole } from "@/lib/auth/require-role";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user-server";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import { STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { resolveDocumentId, strapiEntryUrl } from "../strapi-document-id";

interface PlaylistWithId {
  id: number;
}

export async function togglePlaylistEnrollment(playlistId: number) {
  try {
    const gate = await requireRole([]);
    if (!gate.ok) {
      return { success: false, error: gate.error };
    }
    const user = gate.user;

    const authorizedUser = await getAuthorizedUserByEmail(user.email, {
      populate: {
        playlists: {
          fields: ["id"],
        },
      },
    });

    const isEnrolled = authorizedUser.playlists?.some(
      (p: PlaylistWithId) => p.id === playlistId,
    );

    const response = await fetch(
      await strapiEntryUrl("authorized-users", authorizedUser),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            playlists: {
              [isEnrolled ? "disconnect" : "connect"]: [
                await resolveDocumentId("playlists", playlistId),
              ],
            },
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to update enrollment");
    }

    // This only writes the user's `playlists` relation (playlist.authorized_users).
    // - playlists: global, because the playlist page / explore derive
    //   "enrolled" from playlist.authorized_users in a shared cache entry.
    // - user(email): the cached record read above, so the next toggle sees
    //   the new state instead of a stale `playlists` list.
    // - userDashboard(id): this user's /dashboard playlists. Other users'
    //   dashboards don't include playlist.authorized_users.
    // No enrollment record changes, so the global enrollments sweep is not
    // needed (the per-user tag is kept as a cheap safety net).
    revalidateTag(CACHE_TAGS.playlists);
    revalidateTag(CACHE_TAGS.user(user.email));
    revalidateTag(CACHE_TAGS.enrollments(authorizedUser.id));
    revalidateTag(CACHE_TAGS.userDashboard(authorizedUser.id));

    return { success: true };
  } catch (error) {
    console.error("Error in togglePlaylistEnrollment:", error);
    return { success: false, error: "Failed to update enrollment" };
  }
}
