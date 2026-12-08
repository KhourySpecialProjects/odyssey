import { DropletsGrid } from "@/components/explore/droplets-grid";
import { DropletsSkeleton } from "@/components/explore/droplets-skeleton";
import { ExploreToolbar } from "@/components/explore/explore-toolbar";
import { getTagFacet } from "@/components/explore/tag-filter";
import {
  splitParam,
  withFacetCounts,
  type FacetItem,
} from "@/lib/explore-filters";
import {
  defaultSort,
  DROPLET_FILTERS,
  playlistSorting,
  sorting,
} from "@/lib/globals";
import { Metadata } from "next";
import { Suspense } from "react";
import { ContentTypeSelector } from "@/components/explore/content-type-selector";
import { PlaylistsGrid } from "@/components/explore/playlists-grid";
import { VoyagesGrid } from "@/components/explore/voyages-grid";
import { getDroplets } from "@/lib/requests/droplet";
import { getPlaylists } from "@/lib/requests/playlist-reads";
import { getVoyages } from "@/lib/requests/voyage";
import {
  getExploreVoyages,
  getUserCompletedVoyageNodeIds,
} from "@/lib/requests/voyage-explore-server";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import { ExploreSearchProvider } from "@/components/explore/explore-search-provider";
import { USER_POPULATES } from "@/lib/requests/user-populates";
import { getEmblemUrls } from "@/lib/badges/explore-emblems";

// Fields read by DropletTile / SortedDropletsGrid. Keep in sync with those
// components; full lesson content is never needed for tiles.
const DROPLET_TILE_FIELDS = [
  "name",
  "slug",
  "type",
  "focusArea",
  "difficulty",
  "description",
  "averageRating",
  "status",
  "createdAt",
];
const DROPLET_TILE_POPULATE = {
  lessons: { fields: ["id", "name", "slug", "orderIndex"] },
  tags: { fields: ["name", "slug"] },
  authorized_users: USER_POPULATES.authorName,
};

// What the playlist card's islands need: each droplet's subject (tags), focus
// area and lesson ids. Lesson names, content and authors are never read.
const PLAYLIST_TILE_POPULATE = {
  droplets: {
    fields: ["id", "slug", "name", "focusArea"],
    populate: {
      lessons: { fields: ["id"] },
      tags: { fields: ["slug", "name"] },
    },
  },
  authorized_users: { fields: ["id"] },
};

export const metadata: Metadata = {
  title: "Explore",
  description: "Discover content on Khoury Odyssey.",
};
const CONTENT_TYPES = ["droplets", "playlists", "voyages"] as const;
type ContentType = (typeof CONTENT_TYPES)[number];

export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ExplorePage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const {
    sort,
    type,
    focusArea,
    difficulty,
    tags,
    contentType: rawContentType,
  } = (await searchParams) as { [key: string]: string };
  // Anything but the three known tabs (e.g. a stale or hand-edited URL) shows
  // droplets; otherwise the fetch and render branches below would disagree.
  const contentType = CONTENT_TYPES.includes(rawContentType as ContentType)
    ? (rawContentType as ContentType)
    : "droplets";
  const { sortKey } = sorting.find((item) => item.slug === sort) || defaultSort;
  const publishedDroplets = [
    { status: { $eq: "published" } },
    { isHidden: false },
  ];
  const dropletFilters = {
    $and: [
      ...publishedDroplets,
      type
        ? { $or: type.split(",").map((val) => ({ type: { $eq: val } })) }
        : {},
      focusArea
        ? {
            $or: focusArea
              .split(",")
              .map((val) => ({ focusArea: { $eq: val } })),
          }
        : {},
      difficulty
        ? {
            $or: difficulty
              .split(",")
              .map((val) => ({ difficulty: { $eq: val } })),
          }
        : {},
      tags
        ? {
            $or: tags
              .split(",")
              .map((val) => ({ tags: { slug: { $eq: val } } })),
          }
        : {},
    ],
  };
  const playlistFilters = { $and: [{ isPublic: true }] };

  // Only the active tab needs full tile data; the other tabs only feed the
  // counts in ContentTypeSelector, so they fetch ids alone. The droplets tab
  // also reads the facet fields of every published droplet, so each filter
  // option can show what choosing it would give.
  const onDroplets = contentType === "droplets";
  const [droplets, playlists, voyages, facetSource, tagFacet] =
    await Promise.all([
      contentType === "droplets"
        ? getDroplets({
            filters: dropletFilters,
            fields: DROPLET_TILE_FIELDS,
            populate: DROPLET_TILE_POPULATE,
          })
        : getDroplets({
            filters: dropletFilters,
            fields: ["id"],
            populate: {},
          }),
      contentType === "playlists"
        ? getPlaylists({
            filters: playlistFilters,
            fields: [
              "id",
              "name",
              "slug",
              "isPublic",
              "description",
              "duration",
              "isArchived",
            ],
            populate: PLAYLIST_TILE_POPULATE,
          })
        : getPlaylists({
            filters: playlistFilters,
            fields: ["id"],
            populate: {},
          }),
      contentType === "voyages" ? getExploreVoyages() : getVoyages(),
      onDroplets
        ? getDroplets({
            filters: { $and: publishedDroplets },
            fields: ["focusArea", "type", "difficulty"],
            populate: { tags: { fields: ["slug"] } },
          })
        : [],
      onDroplets ? getTagFacet() : null,
    ]);
  const emblemUrls = onDroplets
    ? await getEmblemUrls(droplets.map((d) => d.id))
    : {};
  // Playlists tab: one badge read for every droplet shown. A failed read just
  // leaves the islands with their focus-area icons.
  const playlistEmblemUrls =
    contentType === "playlists"
      ? await getEmblemUrls(
          playlists.flatMap((p) => (p.droplets ?? []).map((d) => d.id)),
        )
      : {};
  // Voyages tab: one badge read for every droplet on a main path (islands wear them).
  const voyageEmblemUrls =
    contentType === "voyages"
      ? await getEmblemUrls(
          voyages.flatMap((v) =>
            (v.voyage_nodes ?? [])
              .filter((n) => n.isMainPath)
              .flatMap((n) =>
                n.droplet
                  ? [n.droplet.id]
                  : (n.playlist?.droplets ?? []).slice(0, 1).map((d) => d.id),
              ),
          ),
        )
      : {};
  // Voyages tab: the learner's completed nodes, in one request for all cards.
  let completedNodeIds: number[] = [];
  if (contentType === "voyages") {
    try {
      const userId = await getAuthorizedUserId(await getCurrentUser());
      if (userId) {
        completedNodeIds = await getUserCompletedVoyageNodeIds(userId);
      }
    } catch (error) {
      console.error("Explore voyage progress read failed:", error);
    }
  }
  const facets = withFacetCounts(
    [...DROPLET_FILTERS, ...(tagFacet ? [tagFacet] : [])],
    facetSource as FacetItem[],
    {
      focusArea: splitParam(focusArea),
      type: splitParam(type),
      difficulty: splitParam(difficulty),
      tags: splitParam(tags),
    },
  );

  return (
    <ExploreSearchProvider>
      <div className="mx-auto w-full max-w-7xl px-4 py-4 md:px-[56px] md:py-8">
        <div className="mb-6">
          <h1 className="text-ink text-4xl leading-tight font-semibold tracking-tight">
            Explore
          </h1>
          <p className="text-muted mt-3 text-sm md:text-xl">
            Discover droplets, playlists and voyages from across Khoury College.
          </p>
        </div>

        <div className="mb-6">
          <ContentTypeSelector
            droplets={droplets.length}
            playlists={playlists.length}
            voyages={voyages.length}
          />
        </div>

        <div className="mb-6">
          <ExploreToolbar
            facets={onDroplets ? facets : []}
            sortOptions={onDroplets ? sorting : playlistSorting}
            resultCount={droplets.length}
          />
        </div>

        <div>
          {contentType === "droplets" ? (
            <Suspense fallback={<DropletsSkeleton />}>
              <DropletsGrid
                droplets={droplets}
                sortKey={sortKey}
                emblemUrls={emblemUrls}
              />
            </Suspense>
          ) : contentType === "voyages" ? (
            <Suspense fallback={<DropletsSkeleton />}>
              <VoyagesGrid
                voyages={voyages}
                completedNodeIds={completedNodeIds}
                emblemUrls={voyageEmblemUrls}
              />
            </Suspense>
          ) : (
            <Suspense fallback={<DropletsSkeleton />}>
              <PlaylistsGrid
                playlists={playlists}
                sortKey={sortKey}
                emblemUrls={playlistEmblemUrls}
              />
            </Suspense>
          )}
        </div>
      </div>
    </ExploreSearchProvider>
  );
}
