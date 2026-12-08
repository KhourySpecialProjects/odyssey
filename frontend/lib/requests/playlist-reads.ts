import "server-only";

import { Playlist } from "@/types";
import { StrapiRequestParams } from "@/types/strapi";
import { fetchAPI } from "@/lib/utils";
import { CACHE_TAGS } from "../cache-tags";
import { requireRole } from "@/lib/auth/require-role";
import { assertOwner } from "@/lib/auth/guards";

// Server-only reads. These take Strapi query options, so they must never be
// "use server" exports: a Server Action would let any browser pick the query
// (ODY-505, ODY-511). Only Server Components and other server code call them.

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
    // Authors are always loaded so a private playlist can be checked below.
    populate: {
      ...(populate as Record<string, unknown>),
      authors: { fields: ["id"] },
    },
    pagination: {
      pageSize: 1,
      page: 1,
    },
  };

  const playlists = await fetchAPI<
    (Playlist & { authors?: { id: number }[] })[]
  >(path, {
    urlParams,
    next: { tags: [CACHE_TAGS.playlists], revalidate: 900 },
  });
  const playlist = playlists[0];
  if (!playlist) return null;

  // Private playlists are only for their authors and admins (ODY-505).
  if (playlist.isPublic === false) {
    const gate = await requireRole([]);
    if (!gate.ok) return null;
    const owner = assertOwner(
      playlist.authors?.map((a) => a.id),
      gate.user,
    );
    if (!owner.ok) return null;
  }

  return playlist;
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

/**
 * Fresh (uncached) author ids of a playlist, for ownership checks.
 * @returns The playlist's identity and author ids, or null if it doesn't exist.
 */
export async function getPlaylistAuthors(
  id: number,
): Promise<{ id: number; documentId?: string; authorIds: number[] } | null> {
  const playlists = await fetchAPI<
    { id: number; documentId?: string; authors?: { id: number }[] }[]
  >("/playlists", {
    urlParams: {
      filters: { id: { $eq: id } },
      fields: ["id"],
      populate: { authors: { fields: ["id"] } },
      pagination: { pageSize: 1, page: 1 },
    },
    cache: "no-store",
  });
  const playlist = playlists?.[0];
  if (!playlist) return null;
  return {
    id: playlist.id,
    documentId: playlist.documentId,
    authorIds: playlist.authors?.map((a) => a.id) ?? [],
  };
}
