import "server-only";

import { getEmblemUrls } from "@/lib/badges/explore-emblems";
import {
  DROPLET_TILE_FIELDS,
  DROPLET_TILE_POPULATE,
  PLAYLIST_TILE_FIELDS,
  PLAYLIST_TILE_POPULATE,
  PUBLISHED_DROPLETS,
} from "@/lib/explore-tile-fields";
import { getDroplets } from "@/lib/requests/droplet";
import { getPickedBadges } from "@/lib/requests/droplet-badge";
import { getPlaylists } from "@/lib/requests/playlist-reads";
import type { Droplet, Playlist } from "@/types";

const SHOWN = 3;

export interface LandingShowcase {
  droplets: Droplet[];
  playlist: Playlist | null;
  emblemUrls: Record<number, string>;
  /** The first shown droplet with a picked badge, for the badge medal */
  badge: { title: string; emblemSvg: string } | null;
}

const EMPTY: LandingShowcase = {
  droplets: [],
  playlist: null,
  emblemUrls: {},
  badge: null,
};

const settle = <T>(result: PromiseSettledResult<T>, fallback: T): T =>
  result.status === "fulfilled" ? result.value : fallback;

/**
 * Real published content for the signed-out landing page: the best-rated
 * droplets (topped up with the newest), the public playlist with the most
 * droplets, their badge emblems and one badge. Any failed read leaves its part
 * empty so the page still renders.
 */
export async function getLandingShowcase(): Promise<LandingShowcase> {
  const dropletRead = {
    fields: DROPLET_TILE_FIELDS,
    populate: DROPLET_TILE_POPULATE,
    pagination: { pageSize: SHOWN, page: 1 },
  };
  const [rated, newest, playlists] = await Promise.allSettled([
    getDroplets({
      ...dropletRead,
      filters: {
        $and: [...PUBLISHED_DROPLETS, { averageRating: { $notNull: true } }],
      },
      sort: ["averageRating:desc"],
    }),
    getDroplets({
      ...dropletRead,
      filters: { $and: PUBLISHED_DROPLETS },
      sort: ["createdAt:desc"],
    }),
    getPlaylists({
      filters: { isPublic: true, isArchived: { $eq: false } },
      fields: PLAYLIST_TILE_FIELDS,
      populate: PLAYLIST_TILE_POPULATE,
      pagination: { pageSize: 10, page: 1 },
      sort: ["updatedAt:desc"],
    }),
  ]);

  const seen = new Set<number>();
  const droplets = [...settle(rated, []), ...settle(newest, [])]
    .filter((d) => !seen.has(d.id) && seen.add(d.id))
    .slice(0, SHOWN);
  const playlist =
    settle(playlists, [])
      .filter((p) => (p.droplets?.length ?? 0) > 1)
      .sort(
        (a, b) => (b.droplets?.length ?? 0) - (a.droplets?.length ?? 0),
      )[0] ?? null;
  if (droplets.length === 0 && !playlist) return EMPTY;

  const ids = [
    ...droplets.map((d) => d.id),
    ...(playlist?.droplets ?? []).map((d) => d.id),
  ];
  const [emblemUrls, picked] = await Promise.allSettled([
    getEmblemUrls(ids),
    droplets.length > 0
      ? getPickedBadges(droplets.map((d) => d.id))
      : Promise.resolve(null),
  ]);

  const pickedResult = settle(picked, null);
  const badges = pickedResult?.ok ? pickedResult.data : [];
  const withBadge = droplets.find((d) =>
    badges.some((b) => b.dropletId === d.id && b.emblemSvg),
  );
  const badgeSvg = badges.find((b) => b.dropletId === withBadge?.id)?.emblemSvg;

  return {
    droplets,
    playlist,
    emblemUrls: settle(emblemUrls, {}),
    badge:
      withBadge && badgeSvg
        ? { title: withBadge.name, emblemSvg: badgeSvg }
        : null,
  };
}
