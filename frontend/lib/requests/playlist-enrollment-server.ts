import "server-only";

/**
 * Server-side playlist enrollment for a given user. NOT a "use server" file, so
 * it is not a public endpoint: group enrollment calls it with a user it has
 * checked (ODY-507). The browser enrolls itself with `togglePlaylistEnrollment`.
 */

import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import { STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { resolveDocumentId, strapiEntryUrl } from "../strapi-document-id";

const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

export async function enrollInPlaylist(playlistId: number, userId: number) {
  try {
    const response = await fetch(
      await strapiEntryUrl("authorized-users", userId),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: {
            playlists: {
              connect: [await resolveDocumentId("playlists", playlistId)],
            },
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to update playlists");
    }
    // Same reasoning as togglePlaylistEnrollment: only this user's
    // `playlists` relation changes (playlists stays global because playlist
    // reads carry authorized_users).
    revalidateTag(CACHE_TAGS.playlists);
    revalidateTag(CACHE_TAGS.enrollments(userId));
    revalidateTag(CACHE_TAGS.userDashboard(userId));
    return { success: true };
  } catch (error) {
    console.error("Error updating playlists:", error);
    return { success: false, error: "Failed to enroll in playlist" };
  }
}
