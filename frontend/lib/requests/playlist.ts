"use server";

import { Playlist } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import { fetchAPI, STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { getCurrentUser } from "../auth/session";
import { getAuthorizedUserByEmail } from "./authorized-user-server";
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
 * Gets the first 25 Playlists matching the specified criteria, unless overridden by `options`.
 * @param options Strapi query modifiers.
 * @returns The matching Playlists.
 */
export async function getPlaylists({
  sort = ["name:asc"],
  filters = { isPublic: true, isArchived: { $eq: false } },
  pagination = { pageSize: 250, page: 1 },
  populate = {
    droplets: {
      populate: {
        lessons: {
          fields: ["id", "name", "slug"],
        },
      },
    },
    authorized_users: {
      fields: ["id"],
    },
  },
  fields = ["id", "name", "slug", "isPublic"],
  includeArchived = false,
}: StrapiRequestParams & { includeArchived?: boolean } = {}): Promise<
  Playlist[]
> {
  const path = `/playlists`;
  const urlParams = {
    sort,
    filters: includeArchived
      ? filters
      : { ...filters, isArchived: { $eq: false } },
    populate,
    fields,
    pagination,
  };

  return await fetchAPI<Playlist[]>(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.playlists], revalidate: 900 },
  });
}

/**
 * Gets the desired Playlist by its unique slug.
 * @param slug The unique slug of the desired Playlist.
 * @param options Strapi query modifiers.
 * @returns The Playlist.
 */
export async function getPlaylistBySlug(
  slug: string,
  {
    populate = {
      droplets: {
        populate: {
          tags: true,
          lessons: {
            fields: ["id", "name", "slug"],
          },
        },
      },
      authors: {
        fields: ["id"],
      },
    },
  }: StrapiRequestParams = {},
): Promise<Playlist | null> {
  const path = `/playlists`;
  const urlParams = {
    filters: {
      slug: {
        $eq: slug,
      },
    },
    populate,
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  const playlists = await fetchAPI<Playlist[]>(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.playlists], revalidate: 900 },
  });

  return playlists[0] || null;
}

/**
 * Gets the desired Playlist by its ID.
 * @param id The ID of the desired Playlist.
 * @param options Strapi query modifiers.
 * @returns The Playlist.
 */
export async function getPlaylistById<T extends Partial<Playlist> = Playlist>(
  id: number,
  { sort, filters, populate, fields = ["*"] }: StrapiRequestParams = {},
): Promise<T> {
  // Strapi v5 single-entry routes take a documentId, so read through the list
  // endpoint with an id filter instead (same as getDropletById).
  const path = `/playlists`;
  const urlParams = {
    sort,
    filters: { ...filters, id: { $eq: id } },
    populate,
    fields,
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  const playlists = await fetchAPI<T[]>(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.playlists], revalidate: 900 },
  });
  const playlist = playlists?.[0];
  if (!playlist) {
    // Keep the failure a missing playlist used to produce (a 404 from /playlists/:id).
    const error = new Error(`Failed to fetch data: HTTP error! status: 404`);
    console.error("Fetch error:", error);
    throw error;
  }
  return playlist;
}

export async function updatePlaylist(
  id: number,
  data: {
    name: string;
    description: string;
    isPublic: boolean;
    droplets?: { id: number }[];
    authors?: { id: number };
    userId?: number;
    slug?: string;
  },
) {
  try {
    let url: string;
    let dropletDocIds: string[] | undefined;
    try {
      [url, dropletDocIds] = await Promise.all([
        strapiEntryUrl("playlists", id),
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
  author: { id: number };
  userId: number;
}) {
  const tempSlug = "random";
  try {
    let authorDocId: string;
    let dropletDocIds: string[];
    try {
      [authorDocId, dropletDocIds] = await Promise.all([
        resolveDocumentId("authorized-users", data.author.id),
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
    revalidateTag(CACHE_TAGS.userContent(data.author.id));
    revalidateTag(CACHE_TAGS.userDashboard(data.author.id));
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
  try {
    const group = await getPlaylistById(id);

    const response = await fetch(
      await strapiEntryUrl("playlists", {
        id,
        documentId: group?.documentId,
      }),
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + STRAPI_ACCESS_TOKEN,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
      },
    );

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
    return { error: "Database Error: Failed to Delete Playlist." };
  }
}

export async function archivePlaylist(
  playlist: Playlist,
  archiveState: boolean,
) {
  try {
    const user = await getCurrentUser();
    if (!user?.email) throw new Error("No email identified");

    const [authorizedUser, fullPlaylist] = await Promise.all([
      getAuthorizedUserByEmail(user.email),
      getPlaylistById<Pick<Playlist, "id"> & { authors?: { id: number }[] }>(
        playlist.id,
        { populate: { authors: { fields: ["id"] } } },
      ),
    ]);

    if (!authorizedUser) {
      return { success: false, error: "Authorized user not found" };
    }
    if (!fullPlaylist) {
      return { success: false, error: "Playlist not found" };
    }

    const isAuthor = fullPlaylist.authors?.some(
      (a) => a.id === authorizedUser.id,
    );
    if (!isAuthor) {
      return {
        success: false,
        error: "Only authors can archive this playlist",
      };
    }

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
