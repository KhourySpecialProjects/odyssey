import "server-only";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { resolveDocumentId } from "@/lib/strapi-document-id";
import { fetchAPI, STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { revalidateTag } from "next/cache";

/**
 * System announcements are official messages, so only server code writes
 * them. This is not a "use server" file: the browser cannot call it. Callers
 * must already have decided who the recipient is.
 */
export const WELCOME_ANNOUNCEMENTS = [
  "Want to see what your friends are up to? Their activity will appear here on your feed — just head to your profile to follow them!",
  "Hey there — welcome to Odyssey! This is where you'll see updates to your droplets, playlists, and groups.",
];

/** Posts `content` to one user. Skips it when that user already has it. */
export async function createSystemAnnouncement(
  content: string,
  recipientId: number,
): Promise<{ success: boolean; error?: unknown }> {
  if (!recipientId) {
    // An announcement with no user is shown to everyone, so refuse.
    return { success: false, error: "Invalid recipient" };
  }
  try {
    const existing = await fetchAPI<{ id: number }[]>("/announcements", {
      urlParams: {
        filters: {
          $and: [
            { authorized_user: { id: { $eq: recipientId } } },
            { type: { $eq: "system" } },
            { content: { $eq: content } },
          ],
        },
        fields: ["id"],
        pagination: { pageSize: 1, page: 1 },
      },
      cache: "no-store",
    });
    if (existing.length > 0) return { success: true };

    const response = await fetch(
      process.env.NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements",
      {
        method: "POST",
        body: JSON.stringify({
          data: {
            authorized_user: await resolveDocumentId(
              "authorized-users",
              recipientId,
            ),
            content,
            firstCreated: new Date().toISOString(),
            type: "system",
          },
        }),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + process.env.STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );
    if (!response.ok) {
      console.error("Response:", await response.text());
      throw new Error("Failed to create announcement");
    }
    revalidateTag(CACHE_TAGS.announcements);
    return { success: true };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error };
  }
}
