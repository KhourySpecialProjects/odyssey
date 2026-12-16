import { USER_POPULATES } from "./user-populates";

export const ENROLLMENT_POPULATES = {
  /** Just droplet.id + viewedLessons ids — covers ~15 callsites */
  minimal: {
    droplet: { fields: ["id"] },
    viewedLessons: { fields: ["id"] },
  },
  /** droplet.id + lesson ids + viewedLessons — for progress tracking */
  withLessonIds: {
    droplet: {
      populate: { lessons: { fields: ["id"] } },
      fields: ["id"],
    },
    viewedLessons: { fields: ["id"] },
  },
  /** Full droplet display data + tags + viewedLessons — for dashboard grids */
  dashboard: {
    droplet: {
      populate: {
        lessons: { fields: ["id", "name", "slug"] },
        tags: { fields: ["id", "name", "slug"] },
        authorized_users: USER_POPULATES.authorName,
      },
      fields: [
        "id",
        "name",
        "slug",
        "type",
        "focusArea",
        "difficulty",
        "averageRating",
        "description",
      ],
    },
    viewedLessons: { fields: ["id", "name", "slug"] },
  },
  /** Droplet, lessons and viewed lesson ids: the Home hero's resume target */
  hero: {
    droplet: {
      populate: {
        lessons: { fields: ["id", "name", "slug", "orderIndex"] },
      },
      fields: ["id", "name", "slug", "type", "focusArea", "description"],
    },
    viewedLessons: { fields: ["id"] },
  },
  /** Dashboard + usersFavorited — only for favorites grid */
  favorites: {
    droplet: {
      populate: {
        lessons: { fields: ["id", "name", "slug"] },
        tags: { fields: ["id", "name", "slug"] },
        usersFavorited: { fields: ["id"] },
        authorized_users: USER_POPULATES.authorName,
      },
      fields: [
        "id",
        "name",
        "slug",
        "type",
        "focusArea",
        "difficulty",
        "averageRating",
        "description",
      ],
    },
    viewedLessons: { fields: ["id", "name", "slug"] },
  },
};
