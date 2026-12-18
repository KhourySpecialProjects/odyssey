import { USER_POPULATES } from "@/lib/requests/user-populates";

// Fields read by DropletTile / SortedDropletsGrid / DropletContentCard. Keep in
// sync with those components; full lesson content is never needed for tiles.
export const DROPLET_TILE_FIELDS = [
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
export const DROPLET_TILE_POPULATE = {
  lessons: { fields: ["id", "name", "slug", "orderIndex"] },
  tags: { fields: ["name", "slug"] },
  authorized_users: USER_POPULATES.authorName,
};

// What the playlist card's islands need: each droplet's focus area and type
// (its colour) and lesson ids. Lesson names, content and authors are never read.
export const PLAYLIST_TILE_POPULATE = {
  droplets: {
    fields: ["id", "slug", "name", "focusArea", "type"],
    populate: {
      lessons: { fields: ["id"] },
    },
  },
  authorized_users: { fields: ["id"] },
};

export const PLAYLIST_TILE_FIELDS = [
  "id",
  "name",
  "slug",
  "isPublic",
  "description",
  "duration",
  "isArchived",
];

export const PUBLISHED_DROPLETS = [
  { status: { $eq: "published" } },
  { isHidden: false },
];
