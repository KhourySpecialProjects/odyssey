"use server";

import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireRole } from "@/lib/auth/require-role";
import type { AuthUser } from "@/lib/auth/guards";
import { getCachedUserSocial } from "@/lib/requests/cached";
import { resolveDocumentId, strapiEntryUrl } from "@/lib/strapi-document-id";
import { fetchAPI, STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";

type KudosTarget = {
  id: number;
  type?: string;
  authorized_user?: { id: number } | null;
  kudosGiven?: { id: number }[];
  droplet?: { id: number; name: string } | null;
};

/**
 * Gives kudos on a friend's "completed a droplet" card. The giver is the
 * signed-in user. The card must be a friend's completion (not your own), and
 * the droplet name comes from that card, not from the browser.
 */
type KudosResult = { success: boolean; error?: string | null };

export async function giveKudos(announcementId: number): Promise<KudosResult> {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };
  return giveKudosAs(gate.user, announcementId);
}

async function giveKudosAs(
  user: AuthUser,
  announcementId: number,
): Promise<KudosResult> {
  {
    try {
      const [card] = await fetchAPI<KudosTarget[]>("/announcements", {
        urlParams: {
          filters: { id: { $eq: announcementId } },
          fields: ["id", "type"],
          populate: {
            authorized_user: { fields: ["id"] },
            kudosGiven: { fields: ["id"] },
            droplet: { fields: ["id", "name"] },
          },
          pagination: { pageSize: 1, page: 1 },
        },
        cache: "no-store",
      });
      const authorId = card?.authorized_user?.id;
      if (card?.type !== "friend" || !authorId || !card.droplet) {
        return { success: false, error: "forbidden" };
      }
      const social = await getCachedUserSocial(user.email);
      const isFriend = (social?.friendships ?? []).some((f) =>
        f.authorized_users?.some((u) => u.id === authorId),
      );
      if (authorId === user.id || !isFriend) {
        return { success: false, error: "forbidden" };
      }
      if (card.kudosGiven?.some((u) => u.id === user.id)) {
        return { success: true, error: null };
      }

      const giver = await resolveDocumentId("authorized-users", user.id);
      const put = await fetch(await strapiEntryUrl("announcements", card.id), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + process.env.STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({
          data: { kudosGiven: { connect: [giver] } },
        }),
      });
      if (!put.ok) throw new Error("Failed to update kudos status");

      const who = social?.firstName
        ? `${social.firstName} ${social.lastName}`
        : user.email;
      const post = await fetch(
        process.env.NEXT_PUBLIC_STRAPI_API_URL + "/api/announcements",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + process.env.STRAPI_ACCESS_TOKEN,
            ...STRAPI_RESPONSE_FORMAT_HEADER,
          },
          body: JSON.stringify({
            data: {
              authorized_user: giver,
              content: `${who} has given you kudos for completing ${card.droplet.name}`,
              droplet: await resolveDocumentId("droplets", card.droplet.id),
              firstCreated: new Date().toISOString(),
              type: "kudos",
            },
          }),
        },
      );
      if (!post.ok) throw new Error("Failed to create announcement");

      revalidateTag(CACHE_TAGS.announcements);
      return { success: true, error: null };
    } catch (error) {
      console.error("Failed to give kudos: ", error);
      return { success: false, error: "failed" };
    }
  }
}
