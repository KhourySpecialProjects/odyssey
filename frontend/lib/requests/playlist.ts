"use server";

import { Playlist } from "@/types";
import { STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { revalidateTag } from "next/cache";
<<<<<<< HEAD
import { getCurrentUser } from "../auth/session";
import { getAuthorizedUserByEmail } from "./authorized-user-server";
=======
import { requireRole } from "@/lib/auth/require-role";
import { assertOwner, withAuth } from "@/lib/auth/guards";
import { getPlaylistAuthors, getPlaylists } from "./playlist-reads";
>>>>>>> origin/develop
import { CACHE_TAGS } from "../cache-tags";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "@/lib/strapi-document-id";
import { readJsonOrNull } from "@/lib/strapi-response";

const NEXT_PUBLIC_STRAPI_API_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL || "http://localhost:1337";
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Public, non-archived playlists for the "add playlist" picker. The query is
 * fixed on the server; the browser chooses nothing.
 */
export async function getPickablePlaylists(): Promise<Playlist[]> {
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  return getPlaylists();
}

export async function updatePlaylist(
  id: number,
  data: {
    name: string;
    description: string;
    isPublic: boolean;
    droplets?: { id: number }[];
    slug?: string;
  },
) {
  return withAuth([], async (user) => {
    const found = await getPlaylistAuthors(id);
    if (!found) return { ok: false, error: "Not Found", data: null };
    const owner = assertOwner(found.authorIds, user);
    if (!owner.ok) return { ok: false, error: owner.error, data: null };
    return applyPlaylistUpdate(found, data);
  });
}

async function applyPlaylistUpdate(
  playlist: { id: number; documentId?: string },
  data: {
    name: string;
    description: string;
    isPublic: boolean;
    droplets?: { id: number }[];
    slug?: string;
  },
) {
  try {
    let url: string;
    let dropletDocIds: string[] | undefined;
    try {
      [url, dropletDocIds] = await Promise.all([
        strapiEntryUrl("playlists", playlist),
        data.droplets &&
          resolveDocumentIds(
            "droplets",
            data.droplets.map((d) => d.id),
          ),
      ]);
    } catch (error) {
      // Same result Strapi's 404 produced before
      if (error instanceof StrapiEntryNotFoundError) {
        return { ok: false, error: "Not Found", data: null };
      }
      throw error;
    }

    const dataToSend = {
      name: data.name,
      description: data.description,
      isPublic: data.isPublic,
      droplets: {
        set: dropletDocIds,
      },
      slug: data.slug,
      regenerateSlug: false,
    };

    const response = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({ data: dataToSend }),
    });

    const responseData = await response.json();

    if (!response.ok || (response.ok && responseData.error)) {
      return {
        ok: false,
        error: responseData.error?.message || "Failed to update playlist",
        data: null,
      };
    }

    revalidateTag(CACHE_TAGS.playlists);
    revalidateTag(CACHE_TAGS.allGroups);
    revalidateTag(CACHE_TAGS.allUserContent);
    revalidateTag(CACHE_TAGS.allUserDashboards);
    return { ok: true, error: null, data: responseData.data };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to update playlist.",
      data: null,
    };
  }
}

export async function createPlaylist(data: {
  name: string;
  isPublic: boolean;
  description: string;
  droplets: { id: number }[];
}) {
  return withAuth([], (user) => applyPlaylistCreate(user, data));
}

async function applyPlaylistCreate(
  user: { id: number; documentId?: string },
  data: {
    name: string;
    isPublic: boolean;
    description: string;
    droplets: { id: number }[];
  },
) {
  const tempSlug = "random";
  try {
    let authorDocId: string;
    let dropletDocIds: string[];
    try {
      [authorDocId, dropletDocIds] = await Promise.all([
        user.documentId
          ? Promise.resolve(user.documentId)
          : resolveDocumentId("authorized-users", user.id),
        resolveDocumentIds(
          "droplets",
          data.droplets.map((d) => d.id),
        ),
      ]);
    } catch (error) {
      if (error instanceof StrapiEntryNotFoundError) {
        return { ok: false, error: "Failed to create playlist", data: null };
      }
      throw error;
    }

    // Relation values are documentIds on Strapi v5
    const dataToSend = {
      name: data.name,
      description: data.description,
      authors: {
        connect: [authorDocId],
      },
      slug: tempSlug, // this gets overwritten by Strapi
      isPublic: data.isPublic,
      droplets: {
        connect: dropletDocIds,
      },
    };

    const response = await fetch(
      `${NEXT_PUBLIC_STRAPI_API_URL}/api/playlists`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({ data: dataToSend }),
      },
    );

    const responseData = await response.json();

    if (!response.ok || (response.ok && responseData.error)) {
      return {
        ok: false,
        error: responseData.error?.message || "Failed to create playlist",
        data: null,
      };
    }

    revalidateTag(CACHE_TAGS.playlists);
    // A new playlist has one author and no enrollees yet, so only the
    // author's /my-content and /dashboard can change.
    revalidateTag(CACHE_TAGS.userContent(user.id));
    revalidateTag(CACHE_TAGS.userDashboard(user.id));
    return { ok: true, error: null, data: responseData.data };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to create playlist.",
      data: null,
    };
  }
}

export async function deletePlaylist(id: number) {
  return withAuth([], async (user) => {
    const found = await getPlaylistAuthors(id);
    if (!found) return { ok: false, error: "Not Found", data: null };
    const owner = assertOwner(found.authorIds, user);
    if (!owner.ok) return { ok: false, error: owner.error, data: null };
    return applyPlaylistDelete(found);
  });
}

async function applyPlaylistDelete(playlist: {
  id: number;
  documentId?: string;
}) {
  try {
    const response = await fetch(await strapiEntryUrl("playlists", playlist), {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    const body = await readJsonOrNull(response);

    if (!response.ok) {
      return { ok: false, error: "Failed to delete playlist.", data: null };
    }

    revalidateTag(CACHE_TAGS.playlists);
    revalidateTag(CACHE_TAGS.authors);
    revalidateTag(CACHE_TAGS.allGroups);
    revalidateTag(CACHE_TAGS.allUserContent);
    revalidateTag(CACHE_TAGS.allUserDashboards);
    return { ok: true, error: null, data: body?.data ?? null };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to Delete Playlist.",
      data: null,
    };
  }
}

export async function archivePlaylist(
  playlist: Pick<Playlist, "id">,
  archiveState: boolean,
) {
  const gate = await requireRole([]);
  if (!gate.ok) return { success: false, error: gate.error };

  try {
    const fullPlaylist = await getPlaylistAuthors(playlist.id);
    if (!fullPlaylist) {
      return { success: false, error: "Playlist not found" };
    }

    const owner = assertOwner(fullPlaylist.authorIds, gate.user);
    if (!owner.ok) return { success: false, error: owner.error };

    const response = await fetch(
      await strapiEntryUrl("playlists", fullPlaylist),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({ data: { isArchived: archiveState } }),
      },
    );

    if (!response.ok) {
      console.error("Archive playlist error:", await response.text());
      throw new Error("Failed to archive playlist");
    }

    // isArchived lives on the playlist itself, so every author's /my-content
    // and every enrollee's /dashboard see it — keep the global sweeps.
    revalidateTag(CACHE_TAGS.playlists);
    revalidateTag(CACHE_TAGS.allUserContent);
    revalidateTag(CACHE_TAGS.allUserDashboards);
    return { success: true };
  } catch (error) {
    console.error("Error archiving playlist:", error);
    return { success: false, error };
  }
}
