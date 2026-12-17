// Calls the capture test makes with sentinel args (ODY-635 D2). SKIPPED holds every other export.
import { ENROLLMENT_POPULATES } from "@/lib/requests/enrollment-populates";
import type { StrapiCollection } from "@/lib/strapi-document-id";

export const SLUG = "ody635-sentinel";
export const EMAIL = "ody635@example.invalid";

export type CapturedRequest = {
  fn: string;
  kind: "read" | "write";
  method: string;
  path: string;
  query: string;
  collection: string;
  body?: unknown;
};

/** Returns a v4-shaped JSON body for a request, or undefined to use the default. */
export type Responder = (req: {
  method: string;
  path: string;
  query: string;
  body?: unknown;
}) => unknown;

export type Call<T> = {
  fn: keyof T & string;
  run: (m: T) => Promise<unknown>;
  respond?: Responder;
};

/** Keeps `fn` typed against the module while the table stays heterogeneous. */
export function defineModule<T>(calls: Call<T>[]): Call<never>[] {
  return calls as unknown as Call<never>[];
}

export const USER = {
  id: 1,
  documentId: "ody635userdoc",
  email: EMAIL,
  firstName: "Sentinel",
  lastName: "User",
} as never;

export const DROPLET = {
  id: 1,
  documentId: "ody635dropletdoc",
  slug: SLUG,
  name: "Sentinel droplet",
  type: "droplet",
  lessons: [],
} as never;

export const PLAYLIST = {
  id: 1,
  documentId: "ody635playlistdoc",
  slug: SLUG,
  name: "Sentinel playlist",
} as never;

export const GROUP = {
  id: 1,
  documentId: "ody635groupdoc",
  slug: SLUG,
  groupName: "Sentinel group",
  members: [],
  admins: [],
  managers: [],
  droplets: [],
  playlists: [],
  voyages: [],
} as never;

// Record<StrapiCollection, true> fails to compile when a collection is added without updating this list.
const COLLECTIONS: Record<StrapiCollection, true> = {
  "access-requests": true,
  "ai-scoring-runs": true,
  "announcement-reads": true,
  announcements: true,
  "authorized-users": true,
  "authorized-user-roles": true,
  "creation-requests": true,
  datasets: true,
  droplets: true,
  "droplet-lessons": true,
  "due-dates": true,
  enrollments: true,
  friendships: true,
  galleries: true,
  groups: true,
  highlights: true,
  "learner-profiles": true,
  lessons: true,
  notes: true,
  "overview-scan-dismissals": true,
  playlists: true,
  reports: true,
  "review-comments": true,
  "review-criteria": true,
  "review-scores": true,
  reviews: true,
  tags: true,
  voyages: true,
  "voyage-enrollments": true,
  "voyage-nodes": true,
  "voyage-node-completions": true,
};
export const ALL_COLLECTIONS = Object.keys(COLLECTIONS) as StrapiCollection[];

// v4-shaped response builders for the write flows' pre-GETs.
const ent = (id: number, attributes: Record<string, unknown> = {}) => ({
  id,
  documentId: `ody635doc${id}`,
  attributes,
});
const rel = (...items: unknown[]) => ({ data: items });
const list = (...items: unknown[]) => ({
  data: items,
  meta: {
    pagination: { page: 1, pageSize: 25, pageCount: 1, total: items.length },
  },
});

type Route = [method: string, path: RegExp, payload: unknown, query?: RegExp];
const routes =
  (table: Route[]): Responder =>
  (req) => {
    const q = decodeURIComponent(req.query);
    for (const [method, pathRe, payload, queryRe] of table) {
      if (
        method === req.method &&
        pathRe.test(req.path) &&
        (!queryRe || queryRe.test(q))
      ) {
        return payload;
      }
    }
    return undefined;
  };

const ME = ent(1, {
  email: "admin@example.invalid",
  firstName: "Ad",
  lastName: "Min",
});
const ME_ROUTE: Route = ["GET", /^\/authorized-users$/, list(ME)];

const QUIZ_BLOCK = {
  id: 11,
  __component: "droplets.quiz",
  questions: [
    {
      id: 12,
      content: "<p>Q</p>",
      answerOptions: [{ id: 13, isCorrect: true, content: "A" }],
    },
  ],
};
const GENERIC_BLOCK = {
  id: 14,
  __component: "droplets.generic",
  content: "<p>Body</p>",
};

const lessonEnt = (id: number, version: "v1" | "v2") =>
  ent(id, {
    name: `Lesson ${id}`,
    slug: `lesson-${id}`,
    type: "lesson",
    orderIndex: id,
    notes: null,
    blocksVersion: version,
    ...(version === "v2"
      ? { blocksV2: [{ type: "paragraph", content: "x" }] }
      : { blocks: [QUIZ_BLOCK, GENERIC_BLOCK] }),
  });

const dropletEnt = (id: number, extra: Record<string, unknown> = {}) =>
  ent(id, {
    name: `Droplet ${id}`,
    slug: `droplet-${id}`,
    focusArea: "technical",
    type: "knowledge",
    difficulty: "beginner",
    description: "d",
    overview: "o",
    status: "published",
    tags: rel(ent(2, { name: "t" })),
    authorized_users: rel(ent(4)),
    prerequisites: rel(ent(8)),
    postrequisites: rel(),
    learningObjectives: [{ id: 3, objective: "Learn" }],
    nextSteps: [{ id: 9, label: "Next", url: "https://example.com" }],
    lessons: rel(lessonEnt(5, "v1"), lessonEnt(6, "v2")),
    ...extra,
  });

// What the review-freeze lookups read: a draft droplet (not in review) in a lesson.
const FREEZE_DROPLET = ent(1, {
  name: "Sentinel droplet",
  inReview: false,
  status: "draft",
  authorized_users: rel(),
});
const FREEZE_LOOKUPS: Route[] = [
  ["GET", /^\/lessons$/, list(ent(1, { droplets: rel(FREEZE_DROPLET) }))],
  ["GET", /^\/droplets$/, list(FREEZE_DROPLET)],
];

const DUPLICATE_DROPLET = routes([
  ME_ROUTE,
  // The write-rights check reads inReview; the draft lookup below does not.
  ["GET", /^\/droplets$/, list(FREEZE_DROPLET), /inReview/],
  ["GET", /^\/droplets$/, list(), /originalDropletId/],
  ["GET", /^\/droplets$/, list(dropletEnt(1))],
]);

const REVIEW_ROW = ent(5, {
  round: 1,
  key: "1:1:1",
  state: "open",
  droplet: { data: ent(1) },
  reviewer: { data: ent(1) },
});
const REVIEW_COMMENT_ROW = ent(7, {
  field: "description",
  body: "Sentinel comment",
  author: { data: ent(1) },
  review: { data: ent(5, { state: "open", droplet: { data: ent(1) } }) },
});

const REVIEW_OPEN_ROUTES = routes([
  ["GET", /^\/droplets$/, list(ent(1, { inReview: true, reviewRound: 1 }))],
  ["POST", /^\/reviews$/, { data: REVIEW_ROW }],
]);

const REVIEW_WRITE_ROUTES = routes([
  ["GET", /^\/reviews$/, list(REVIEW_ROW)],
  ["GET", /^\/review-comments$/, list(REVIEW_COMMENT_ROW)],
  ["GET", /^\/review-scores$/, list(ent(9, { value: 3 }))],
  ["GET", /^\/lessons$/, list(ent(6, { name: "Lesson 6" }))],
]);

// A comment of sent feedback on a droplet the sentinel user wrote (ODY-881)
const REPLY_ROUTES = routes([
  ["GET", /^\/review-comments$/, list(), /\$or/],
  [
    "GET",
    /^\/review-comments$/,
    list(
      ent(7, {
        field: "description",
        anchor: {},
        review: {
          data: ent(5, {
            state: "sent",
            droplet: {
              data: ent(1, {
                status: "draft",
                authorized_users: { data: [ent(1)] },
              }),
            },
          }),
        },
      }),
    ),
  ],
  [
    "POST",
    /^\/review-comments$/,
    { data: ent(30, { body: "Sentinel reply" }) },
  ],
]);

// The sentinel user's own reply on sent feedback for a droplet they wrote
const OWN_REPLY_ROUTES = routes([
  ["GET", /^\/review-comments$/, list(), /\$or|\$gt/],
  [
    "GET",
    /^\/review-comments$/,
    list(
      ent(7, {
        parent: { data: ent(4) },
        author: { data: ent(1) },
        review: {
          data: ent(5, {
            state: "sent",
            droplet: {
              data: ent(1, {
                status: "draft",
                authorized_users: { data: [ent(1)] },
              }),
            },
          }),
        },
      }),
    ),
  ],
  ["PUT", /^\/review-comments\//, { data: ent(7, { body: "Edited reply" }) }],
  ["DELETE", /^\/review-comments\//, null],
]);

// The newest reply on a droplet the sentinel user wrote (ODY-881)
const THREAD_STAMP_ROUTES = routes([
  [
    "GET",
    /^\/review-comments$/,
    list(
      ent(7, {
        updatedAt: "2026-11-04T00:00:00.000Z",
        review: {
          data: ent(5, {
            droplet: {
              data: ent(1, { authorized_users: { data: [ent(1)] } }),
            },
          }),
        },
      }),
    ),
  ],
]);

// A sent review on a draft the sentinel user didn't write, with a creator reply (ODY-894)
const AWAITING_REVIEW = ent(5, {
  round: 1,
  droplet: {
    data: ent(1, {
      name: "Sentinel droplet",
      slug: "sentinel-droplet",
      authorized_users: { data: [ent(2)] },
    }),
  },
});
const AWAITING_ROUTES = routes([
  ["GET", /^\/reviews$/, list(AWAITING_REVIEW)],
  [
    "GET",
    /^\/review-comments$/,
    list(ent(7, { review: { data: ent(5) } })),
    /\$null/,
  ],
  [
    "GET",
    /^\/review-comments$/,
    list(
      ent(8, {
        createdAt: "2026-11-04T00:00:00.000Z",
        parent: { data: ent(7) },
        author: { data: ent(2) },
      }),
    ),
  ],
]);

const MY_REVIEW_ROUTES = routes([
  ["GET", /^\/droplets$/, list(ent(1, { inReview: true, reviewRound: 1 }))],
  ["GET", /^\/reviews$/, list(REVIEW_ROW)],
  ["GET", /^\/review-comments$/, list(REVIEW_COMMENT_ROW)],
]);

const PLAYLIST_OWNED_ROUTES = routes([
  ["GET", /^\/playlists$/, list(ent(1, { authors: [ent(1, {})] }))],
]);

const AI_RUN_ROUTES = routes([
  ["GET", /^\/droplets$/, list(ent(1, { inReview: true, reviewRound: 1 }))],
  ["GET", /^\/reviews$/, list(REVIEW_ROW)],
  ["GET", /^\/ai-scoring-runs$/, list(ent(40, { runState: "done" }))],
]);

const REVIEW_PANEL_ROUTES = routes([
  ["GET", /^\/droplets$/, list(ent(1, { inReview: true, reviewRound: 1 }))],
  ["GET", /^\/review-criteria$/, list(ent(2, { name: "Tone", order: 0 }))],
  ["GET", /^\/reviews$/, list(REVIEW_ROW)],
  ["GET", /^\/review-scores$/, list(ent(9, { key: "5:6:2", value: 3 }))],
  ["GET", /^\/review-comments$/, list(REVIEW_COMMENT_ROW)],
  ["GET", /^\/ai-scoring-runs$/, list(ent(4, { runState: "done" }))],
]);

const MENTOR_SETTING_ROUTES = routes([
  [
    "GET",
    /^\/mentor-setting$/,
    {
      data: ent(1, {
        enabled: true,
        personalize: true,
        pilotGroups: rel(ent(7)),
      }),
    },
  ],
  ["GET", /^\/groups$/, list(ent(7))],
]);

const STREAK_ROUTES = routes([
  ME_ROUTE,
  [
    "GET",
    /^\/streak-days$/,
    list(ent(1, { date: "2026-11-10", lessonIds: [1, 2], revived: false })),
  ],
  [
    "POST",
    /^\/streak-days\/revive$/,
    { data: { date: "2026-11-09", revivesLeft: 1, added: true } },
  ],
]);

const OVERVIEW_SCAN_ROUTES = routes([
  ["GET", /^\/droplets$/, list(ent(1, { authorized_users: [{ id: 1 }] }))],
  ["GET", /^\/overview-scans$/, list(ent(3, { passed: 1, results: [] }))],
  [
    "GET",
    /^\/overview-scan-dismissals$/,
    list(
      ent(5, {
        checkId: "style",
        ruleId: "sentence-case",
        partId: "1",
        blockId: null,
        message: "m",
        createdAt: "2026-11-09T10:00:00.000Z",
      }),
    ),
  ],
]);

type Mod = Record<string, unknown>;
const call = <T extends Mod>(
  fn: keyof T & string,
  run: (m: T) => Promise<unknown>,
  respond?: Responder,
): Call<T> => ({ fn, run, ...(respond && { respond }) });

/** Request modules (keys of CAPTURED / SKIPPED) and where they live. */
export const MODULE_PATHS: Record<string, string> = {
  "admin-stats": "@/lib/requests/admin-stats",
  "ai-scoring": "@/lib/requests/ai-scoring",
  "ai-scoring-prompt": "@/lib/requests/ai-scoring-prompt",
  "overview-scan": "@/lib/requests/overview-scan",
  analytics: "@/lib/requests/analytics",
  "authorized-user-roles": "@/lib/requests/authorized-user-roles",
  "authorized-user": "@/lib/requests/authorized-user",
  "authorized-user-server": "@/lib/requests/authorized-user-server",
  cached: "@/lib/requests/cached",
  data: "@/lib/requests/data",
  dataset: "@/lib/requests/dataset",
  "droplet-analytics": "@/lib/requests/droplet-analytics",
  "droplet-badge": "@/lib/requests/droplet-badge",
  "droplet-rating": "@/lib/requests/droplet-rating",
  droplet: "@/lib/requests/droplet",
  enrollment: "@/lib/requests/enrollment",
  feed: "@/lib/requests/feed",
  friends: "@/lib/requests/friends",
  galleries: "@/lib/requests/galleries",
  groups: "@/lib/requests/groups",
  highlights: "@/lib/requests/highlights",
  "droplet-authors": "@/lib/requests/droplet-authors",
  "lesson-delete": "@/lib/requests/lesson-delete",
  "lesson-lock": "@/lib/requests/lesson-lock",
  lesson: "@/lib/requests/lesson",
  "learner-enrollments": "@/lib/requests/learner-enrollments",
  "mentor-feedback": "@/lib/requests/mentor-feedback",
  "mentor-chats": "@/lib/requests/mentor-chats",
  "mentor-setting": "@/lib/requests/mentor-setting",
  "quiz-attempt": "@/lib/requests/quiz-attempt",
  "quiz-attempts-recent": "@/lib/requests/quiz-attempts-recent",
  notes: "@/lib/requests/notes",
  "playlist-enrollment": "@/lib/requests/playlist-enrollment",
  "playlist-enrollment-server": "@/lib/requests/playlist-enrollment-server",
  "enrollment-server": "@/lib/requests/enrollment-server",
  "voyage-enrollment-server": "@/lib/requests/voyage-enrollment-server",
  "voyage-explore-server": "@/lib/requests/voyage-explore-server",
  playlist: "@/lib/requests/playlist",
  "playlist-reads": "@/lib/requests/playlist-reads",
  posthog: "@/lib/requests/posthog",
  recommendations: "@/lib/requests/recommendations",
  reviews: "@/lib/requests/reviews",
  "review-queue": "@/lib/requests/review-queue",
  reminders: "@/lib/requests/reminders",
  streaks: "@/lib/requests/streaks",
  tag: "@/lib/requests/tag",
  "user-activity": "@/lib/requests/user-activity",
  "voyage-enrollment": "@/lib/requests/voyage-enrollment",
  voyage: "@/lib/requests/voyage",
  // Outside callers named in the plan inventory; not part of the coverage scan.
  actions: "@/lib/actions",
  options: "@/lib/auth/options",
  "unclaimed-page": "@/app/(voyages)/v/[slug]/unclaimed/[nodeId]/page",
};

export const CAPTURED: Record<string, Call<never>[]> = {
  actions: defineModule<typeof import("@/lib/actions")>([
    call("fetchCreationRequests", (m) => m.fetchCreationRequests()),
    call("fetchCreationRequestByUser", (m) => m.fetchCreationRequestByUser()),
  ]),
  options: defineModule<typeof import("@/lib/auth/options")>([
    call("authOptions", (m) =>
      Promise.resolve(
        m.authOptions.callbacks?.jwt?.({
          token: {},
          user: { id: "1", email: EMAIL },
          account: { provider: "github" },
        } as never),
      ),
    ),
  ]),
  "unclaimed-page": defineModule<
    typeof import("@/app/(voyages)/v/[slug]/unclaimed/[nodeId]/page")
  >([
    call("default", (m) =>
      m.default({ params: Promise.resolve({ slug: SLUG, nodeId: "1" }) }),
    ),
  ]),
  "admin-stats": defineModule<typeof import("@/lib/requests/admin-stats")>([
    call("getAdminDashboardStats", (m) => m.getAdminDashboardStats()),
  ]),
  analytics: defineModule<typeof import("@/lib/requests/analytics")>([
    call("getRetentionData", (m) => m.getRetentionData()),
  ]),
  "authorized-user-roles": defineModule<
    typeof import("@/lib/requests/authorized-user-roles")
  >([
    call("getAuthorizedUserRoleIdByTitle", (m) =>
      m.getAuthorizedUserRoleIdByTitle(SLUG),
    ),
  ]),
  "authorized-user-server": defineModule<
    typeof import("@/lib/requests/authorized-user-server")
  >([
    call("getAuthorizedUserByEmail", (m) => m.getAuthorizedUserByEmail(EMAIL)),
    call("getAuthorizedUsersByEmails", (m) =>
      m.getAuthorizedUsersByEmails([EMAIL]),
    ),
    call("fetchAuthorizedUsers", (m) => m.fetchAuthorizedUsers()),
    call("countAuthorizedUsers", (m) => m.countAuthorizedUsers()),
    call("fetchContentCreators", (m) => m.fetchContentCreators()),
    call("fetchWebsiteCreators", (m) => m.fetchWebsiteCreators()),
    call("fetchIsAuthorizedUser", (m) => m.fetchIsAuthorizedUser(EMAIL)),
  ]),
  "authorized-user": defineModule<
    typeof import("@/lib/requests/authorized-user")
  >([
    call("searchAuthorizedUsers", (m) => m.searchAuthorizedUsers(SLUG)),
    call("fetchUserCards", (m) => m.fetchUserCards([1])),
    call("resolveEmailsToUserIds", (m) => m.resolveEmailsToUserIds([EMAIL])),
    call(
      "updateUserInfo",
      (m) =>
        m.updateUserInfo(1, {
          first: "A",
          last: "B",
          bio: "bio",
          roles: ["Faculty"] as never,
          profilePhoto: "https://example.com/p.png",
          isEnabled: true,
          isPublic: true,
          firstTime: false,
          linkedin: "https://linkedin.com/in/x",
          github: "https://github.com/x",
          website: "https://example.com",
        }),
      routes([
        [
          "GET",
          /^\/authorized-user-roles$/,
          list(ent(7, { title: "Faculty" })),
        ],
      ]),
    ),
  ]),
  cached: defineModule<typeof import("@/lib/requests/cached")>([
    call("getCachedUser", (m) => m.getCachedUser(EMAIL)),
    call("getCachedUserSocial", (m) => m.getCachedUserSocial(EMAIL)),
    call("getCachedUserCreation", (m) => m.getCachedUserCreation(EMAIL)),
    call("getCachedEnrollments", (m) => m.getCachedEnrollments(1)),
    call("getCachedEnrollmentsWithLessonIds", (m) =>
      m.getCachedEnrollmentsWithLessonIds(1),
    ),
    call("getCachedEnrollmentsDashboard", (m) =>
      m.getCachedEnrollmentsDashboard(1),
    ),
    call("getCachedEnrollmentsFavorites", (m) =>
      m.getCachedEnrollmentsFavorites(1),
    ),
    call("getCachedUserDashboardFull", (m) =>
      m.getCachedUserDashboardFull(EMAIL),
    ),
    call("getCachedUserGroups", (m) => m.getCachedUserGroups(1)),
    call("getCachedUserDueDates", (m) => m.getCachedUserDueDates(1)),
    call("getCachedLessonBySlug", (m) => m.getCachedLessonBySlug(SLUG)),
    call("getCachedDraftDropletBySlug", (m) =>
      m.getCachedDraftDropletBySlug(SLUG),
    ),
    call("getCachedDraftDropletOptions", (m) =>
      m.getCachedDraftDropletOptions(),
    ),
    call("getCachedDropletBySlug", (m) => m.getCachedDropletBySlug(SLUG)),
    call("getCachedVoyageEnrollment", (m) => m.getCachedVoyageEnrollment(1, 1)),
    call("getCachedVoyageEnrollmentsByUser", (m) =>
      m.getCachedVoyageEnrollmentsByUser(1),
    ),
  ]),
  data: defineModule<typeof import("@/lib/requests/data")>([
    call("fetchDroplets", (m) => m.fetchDroplets()),
    call("fetchGroups", (m) => m.fetchGroups()),
    call("fetchAccessRequests", (m) => m.fetchAccessRequests()),
    call("fetchReports", (m) => m.fetchReports()),
  ]),
  dataset: defineModule<typeof import("@/lib/requests/dataset")>([
    call("getDatasetsByDropletId", (m) => m.getDatasetsByDropletId(1)),
  ]),
  "droplet-analytics": defineModule<
    typeof import("@/lib/requests/droplet-analytics")
  >([call("getDropletAnalytics", (m) => m.getDropletAnalytics(1))]),
  droplet: defineModule<typeof import("@/lib/requests/droplet")>([
    call("getDroplets", (m) => m.getDroplets()),
    call("getDropletBySlug", (m) => m.getDropletBySlug(SLUG)),
    call("getDropletById", (m) => m.getDropletById(1)),
    call("getDraftDroplets", (m) => m.getDraftDroplets()),
    call("getInReviewDroplets", (m) => m.getInReviewDroplets()),
    call("getRandomFunFactDroplet", (m) => m.getRandomFunFactDroplet()),
    call("getFavoritedDropletIds", (m) => m.getFavoritedDropletIds()),
    call("getAddableDroplets", (m) => m.getAddableDroplets()),
    call("findDropletByName", (m) => m.findDropletByName("Sentinel droplet")),
    call("getDropletForExport", (m) => m.getDropletForExport(SLUG)),
    call(
      "updateDroplet",
      (m) =>
        m.updateDroplet(
          1,
          {
            name: "Sentinel droplet",
            slug: SLUG,
            focusArea: "technical",
            type: "knowledge",
            difficulty: "beginner",
            isHidden: false,
            presentationEnabled: true,
            learningObjectives: ["Learn"],
            nextSteps: [{ label: "Next", url: "https://example.com" }],
            description: "d",
            overview: "o",
            authorized_users: [1],
            tagIds: [1],
            prerequisiteIds: [2],
            postrequisiteIds: [3],
            lessons: [{ id: 1 }],
            datasets: [1] as never,
            status: "draft",
          },
          { regenerateSlug: false },
        ),
      // The caller writes the droplet: only an author sets status outside review (ODY-860)
      routes([
        [
          "GET",
          /^\/droplets$/,
          list(
            ent(1, {
              ...FREEZE_DROPLET.attributes,
              authorized_users: rel(ent(1)),
            }),
          ),
        ],
      ]),
    ),
    call(
      "createDroplet",
      (m) =>
        m.createDroplet({
          name: "Sentinel droplet",
          focusArea: "technical",
          type: "knowledge",
          difficulty: "beginner",
          tagIds: [1],
          learningObjectives: ["Learn"],
        }),
      routes([ME_ROUTE]),
    ),
    call("duplicateDroplet", (m) => m.duplicateDroplet(1), DUPLICATE_DROPLET),
    call(
      "favoriteDroplet",
      (m) => m.favoriteDroplet(1, true),
      routes([
        ME_ROUTE,
        [
          "GET",
          /^\/droplets\/doc1$/,
          { data: ent(1, { usersFavorited: rel(ent(9)) }) },
        ],
      ]),
    ),
  ]),
  "enrollment-server": defineModule<
    typeof import("@/lib/requests/enrollment-server")
  >([
    call("getEnrollmentsByAuthorizedUser", (m) =>
      m.getEnrollmentsByAuthorizedUser(1),
    ),
    // The Home hero read (lib/home/get-home-hero.ts)
    call("getEnrollmentsByAuthorizedUser", (m) =>
      m.getEnrollmentsByAuthorizedUser(1, {
        fields: ["id", "isComplete", "isArchived", "lastProgressDate"],
        filters: {
          isArchived: { $eq: false },
          lastProgressDate: { $notNull: true },
        },
        sort: ["lastProgressDate:desc"],
        pagination: { pageSize: 50, page: 1 },
        populate: ENROLLMENT_POPULATES.hero,
      }),
    ),
    call("getEnrollmentsForGroupMembers", (m) =>
      m.getEnrollmentsForGroupMembers([1], [1]),
    ),
    call("getEnrollmentByUserAndDroplet", (m) =>
      m.getEnrollmentByUserAndDroplet(1, 1),
    ),
    call("getEnrollByID", (m) => m.getEnrollByID("1")),
    call("calculateDropletAverageRating", (m) =>
      m.calculateDropletAverageRating(DROPLET),
    ),
    call("fetchEnrollmentMetadata", (m) => m.fetchEnrollmentMetadata()),
  ]),
  enrollment: defineModule<typeof import("@/lib/requests/enrollment")>([
    call(
      "createEnrollment",
      (m) => m.createEnrollment(DROPLET, [{ id: 1 }] as never),
      routes([ME_ROUTE]),
    ),
    call(
      "updateViewedLessons",
      (m) => m.updateViewedLessons("1", 2, [2, 3]),
      routes([
        ME_ROUTE,
        [
          "GET",
          /^\/enrollments$/,
          list(
            ent(1, {
              isComplete: false,
              viewedLessons: rel(),
              droplet: { data: ent(1, { lessons: rel(ent(2), ent(3)) }) },
              authorizedUser: { data: ent(1) },
            }),
          ),
        ],
      ]),
    ),
  ]),
  feed: defineModule<typeof import("@/lib/requests/feed")>([
    call("fetchAnnouncements", (m) => m.fetchAnnouncements(1, ["Student"])),
    call("getUnreadAnnouncementCount", (m) => m.getUnreadAnnouncementCount()),
    call("fetchUserAnnouncements", (m) => m.fetchUserAnnouncements(1, 1)),
    call("createFriendAnnouncement", (m) =>
      m.createFriendAnnouncement(DROPLET),
    ),
  ]),
  friends: defineModule<typeof import("@/lib/requests/friends")>([
    call("fetchFriends", (m) => m.fetchFriends(USER)),
    call("getSentRequestIds", (m) => m.getSentRequestIds(USER)),
    call("fetchSuggestionsById", (m) => m.fetchSuggestionsById(1)),
  ]),
  galleries: defineModule<typeof import("@/lib/requests/galleries")>([
    call("getGalleryBySlug", (m) => m.getGalleryBySlug(SLUG)),
  ]),
  groups: defineModule<typeof import("@/lib/requests/groups")>([
    call("getManagedGroups", (m) => m.getManagedGroups()),
    call("getGroupBySlug", (m) => m.getGroupBySlug(SLUG)),
    call("getGroupByID", (m) => m.getGroupByID(1)),
    call("getUserGroups", (m) => m.getUserGroups()),
    call("getGroupBySlugV2", (m) => m.getGroupBySlugV2(SLUG)),
    call("getGroupDueDate", (m) => m.getGroupDueDate(DROPLET, 1)),
    call("getGroupDueDates", (m) => m.getGroupDueDates(1)),
    call("getUserDueDates", (m) => m.getUserDueDates()),
    call("getUserDueDates", (m) =>
      m.getUserDueDates({ groupId: 1, fields: ["createdAt"] }),
    ),
    call("createGroup", (m) =>
      m.createGroup({
        groupName: "Sentinel group",
        description: "d",
        semester: "Open Membership",
        initialMembers: { admins: [1], managers: [1], memberIds: [1] },
        droplets: [1],
        playlists: [1],
        voyages: [1],
      }),
    ),
    call(
      "updateGroup",
      (m) =>
        m.updateGroup(1, {
          groupName: "Sentinel group",
          description: "d",
          semester: "Open Membership",
          isArchived: false,
          admins: [1],
          managers: [1],
          memberIds: [1],
          droplets: [{ id: 1 }],
          playlists: [{ id: 1 }],
          voyages: [{ id: 1 }],
        }),
      routes([["GET", /^\/groups$/, list(ent(1))]]),
    ),
    call(
      "assignDropletDueDate",
      (m) => m.assignDropletDueDate("2030-01-01", 1, 1),
      routes([
        ["GET", /^\/groups$/, list(ent(1, { members: rel(ent(1), ent(2)) }))],
        [
          "GET",
          /^\/due-dates$/,
          list(ent(50, { authorized_user: { data: ent(1) } })),
        ],
      ]),
    ),
  ]),
  highlights: defineModule<typeof import("@/lib/requests/highlights")>([
    call("createHighlight", (m) =>
      m.createHighlight({
        text: "t",
        color: "#fff300",
        position: { start: 0, end: 1 },
        blockId: 1,
        lessonId: 1,
      }),
    ),
    call("getHighlightsByDroplet", (m) => m.getHighlightsByDroplet(1, 1)),
    call("getAllHighlightsByUser", (m) => m.getAllHighlightsByUser(1)),
    call("getHighlightsByAuthorizedUserAndLesson", (m) =>
      m.getHighlightsByAuthorizedUserAndLesson(1, SLUG),
    ),
  ]),
  lesson: defineModule<typeof import("@/lib/requests/lesson")>([
    call("getLessonBySlug", (m) => m.getLessonBySlug(SLUG)),
    call(
      "getLatestLessonContent",
      (m) => m.getLatestLessonContent(1),
      routes(FREEZE_LOOKUPS),
    ),
    call(
      "updateLesson",
      (m) =>
        m.updateLesson(
          1,
          {
            name: "Sentinel lesson",
            slug: SLUG,
            blocks: [QUIZ_BLOCK, GENERIC_BLOCK] as never,
            blocksV2: [{ type: "paragraph", content: "x" }],
            blocksVersion: "v1",
            orderIndex: 0,
          },
          { regenerateSlug: false },
        ),
      routes(FREEZE_LOOKUPS),
    ),
    call(
      "addLesson",
      (m) =>
        m.addLesson({
          name: "Sentinel lesson",
          dropletId: 1,
          orderIndex: 1,
          blocksV2: [{ type: "paragraph", content: "x" }],
          blocksVersion: "v2",
        }),
      routes(FREEZE_LOOKUPS),
    ),
    call(
      "duplicateLessonToDroplet",
      (m) => m.duplicateLessonToDroplet(5, 1, 3),
      routes([
        ...FREEZE_LOOKUPS,
        ["GET", /^\/lessons\/doc5$/, { data: lessonEnt(5, "v1") }],
      ]),
    ),
    call(
      "duplicateLessonToDroplet",
      (m) => m.duplicateLessonToDroplet(6, 1, 4),
      routes([
        ...FREEZE_LOOKUPS,
        ["GET", /^\/lessons\/doc6$/, { data: lessonEnt(6, "v2") }],
      ]),
    ),
  ]),
  notes: defineModule<typeof import("@/lib/requests/notes")>([
    call("getNotesByAuthorizedUserAndLesson", (m) =>
      m.getNotesByAuthorizedUserAndLesson(1, SLUG),
    ),
    call("getNotesByDroplet", (m) => m.getNotesByDroplet(1, 1)),
    call("getAllNotesByUser", (m) => m.getAllNotesByUser(1)),
    call("createNote", (m) =>
      m.createNote(
        { id: 1 } as never,
        { id: 1 } as never,
        10,
        1,
        { id: 1 } as never,
        "c",
      ),
    ),
  ]),
  "playlist-reads": defineModule<
    typeof import("@/lib/requests/playlist-reads")
  >([
    call("getPlaylists", (m) => m.getPlaylists()),
    call("getPlaylistBySlug", (m) => m.getPlaylistBySlug(SLUG)),
    call("getPlaylistById", (m) => m.getPlaylistById(1)),
    call("getPlaylistAuthors", (m) => m.getPlaylistAuthors(1)),
  ]),
  playlist: defineModule<typeof import("@/lib/requests/playlist")>([
    call("getPickablePlaylists", (m) => m.getPickablePlaylists()),
    call(
      "updatePlaylist",
      (m) =>
        m.updatePlaylist(1, {
          name: "Sentinel playlist",
          description: "d",
          isPublic: true,
          droplets: [{ id: 1 }],
          slug: SLUG,
        }),
      PLAYLIST_OWNED_ROUTES,
    ),
    call("createPlaylist", (m) =>
      m.createPlaylist({
        name: "Sentinel playlist",
        isPublic: true,
        description: "d",
        droplets: [{ id: 1 }],
      }),
    ),
  ]),
  "ai-scoring": defineModule<typeof import("@/lib/requests/ai-scoring")>([
    call("getAiScoringRun", (m) => m.getAiScoringRun(1), AI_RUN_ROUTES),
  ]),
  "learner-enrollments": defineModule<
    typeof import("@/lib/requests/learner-enrollments")
  >([call("getLearnerEnrollments", (m) => m.getLearnerEnrollments(1))]),
  "mentor-setting": defineModule<
    typeof import("@/lib/requests/mentor-setting")
  >([
    call(
      "getMentorSetting",
      (m) => m.getMentorSetting(),
      MENTOR_SETTING_ROUTES,
    ),
    call(
      "mentorVisibleFor",
      (m) => m.mentorVisibleFor({ enabled: true, pilotGroupIds: [7] }, 1),
      MENTOR_SETTING_ROUTES,
    ),
  ]),
  "overview-scan": defineModule<typeof import("@/lib/requests/overview-scan")>([
    call(
      "getLatestOverviewScan",
      (m) => m.getLatestOverviewScan(1),
      OVERVIEW_SCAN_ROUTES,
    ),
    call(
      "getScanDismissals",
      (m) => m.getScanDismissals(1),
      OVERVIEW_SCAN_ROUTES,
    ),
  ]),
  recommendations: defineModule<
    typeof import("@/lib/requests/recommendations")
  >([
    call(
      "getMyRecommendations",
      (m) =>
        m.getMyRecommendations({
          surface: "activity",
          limit: 3,
          excludeDropletIds: [7],
        }),
      routes([ME_ROUTE]),
    ),
  ]),
  streaks: defineModule<typeof import("@/lib/requests/streaks")>([
    call("getMyStreak", (m) => m.getMyStreak(), STREAK_ROUTES),
    call("reviveStreak", (m) => m.reviveStreak(), STREAK_ROUTES),
  ]),
  reviews: defineModule<typeof import("@/lib/requests/reviews")>([
    call("getOrOpenReview", (m) => m.getOrOpenReview(1), REVIEW_OPEN_ROUTES),
    call(
      "addComment",
      (m) =>
        m.addComment({
          reviewId: 5,
          lessonId: 6,
          field: "blocks",
          anchor: {
            v: 1,
            field: "blocks",
            blockId: "b1",
            quote: "q",
            prefix: "",
            suffix: "",
          },
          body: "Sentinel comment",
        }),
      REVIEW_WRITE_ROUTES,
    ),
    call("editComment", (m) => m.editComment(7, "Edited"), REVIEW_WRITE_ROUTES),
    call("deleteComment", (m) => m.deleteComment(7), REVIEW_WRITE_ROUTES),
    call(
      "resolveComment",
      (m) => m.resolveComment(7, true),
      REVIEW_WRITE_ROUTES,
    ),
    call(
      "replyToComment",
      (m) => m.replyToComment(7, "Sentinel reply"),
      REPLY_ROUTES,
    ),
    call("editReply", (m) => m.editReply(7, "Edited reply"), OWN_REPLY_ROUTES),
    call("deleteReply", (m) => m.deleteReply(7), OWN_REPLY_ROUTES),
    call("getThreadStamp", (m) => m.getThreadStamp(1), THREAD_STAMP_ROUTES),
    call(
      "getReviewForDroplet",
      (m) => m.getReviewForDroplet(1),
      REVIEW_WRITE_ROUTES,
    ),
    call(
      "getReviewsAwaitingReply",
      (m) => m.getReviewsAwaitingReply(),
      AWAITING_ROUTES,
    ),
    call("getMyReview", (m) => m.getMyReview(1), MY_REVIEW_ROUTES),
    call("getReviewPanel", (m) => m.getReviewPanel(1), REVIEW_PANEL_ROUTES),
  ]),
  "droplet-authors": defineModule<
    typeof import("@/lib/requests/droplet-authors")
  >([call("getAuthorNames", (m) => m.getAuthorNames([1, 2]))]),
  "review-queue": defineModule<typeof import("@/lib/requests/review-queue")>([
    call("getReviewQueueCount", (m) => m.getReviewQueueCount()),
  ]),
  tag: defineModule<typeof import("@/lib/requests/tag")>([
    call("getTags", (m) => m.getTags()),
    call("getTagBySlug", (m) => m.getTagBySlug(SLUG)),
  ]),
  voyage: defineModule<typeof import("@/lib/requests/voyage")>([
    call("getVoyages", (m) => m.getVoyages()),
    call("getVoyagesAdmin", (m) => m.getVoyagesAdmin()),
    call("getVoyageBySlug", (m) => m.getVoyageBySlug(SLUG)),
    call("getArchivedVoyagesForAuthor", (m) => m.getArchivedVoyagesForAuthor()),
    call("createVoyageWithNodes", (m) =>
      m.createVoyageWithNodes({
        name: "Sentinel voyage",
        description: "d",
        status: "draft",
        isSequential: true,
        authorId: 1,
        nodes: [
          {
            localId: "a",
            nodeType: "playlist",
            playlistId: 1,
            dropletId: null,
            label: "Main playlist",
            isMainPath: true,
            branchType: "required",
            parentLocalId: null,
            orderIndex: 0,
          },
          {
            localId: "b",
            nodeType: "droplet",
            playlistId: null,
            dropletId: null,
            label: "Placeholder",
            isMainPath: true,
            branchType: "required",
            parentLocalId: null,
            orderIndex: 1,
          },
          {
            localId: "c",
            nodeType: "droplet",
            playlistId: null,
            dropletId: 1,
            label: "Branch",
            isMainPath: false,
            branchType: "optional",
            parentLocalId: "a",
            orderIndex: 0,
          },
        ],
      }),
    ),
  ]),
  "voyage-enrollment-server": defineModule<
    typeof import("@/lib/requests/voyage-enrollment-server")
  >([
    call("getVoyageEnrollment", (m) => m.getVoyageEnrollment(1, 1)),
    call("getVoyageEnrollmentsByUser", (m) => m.getVoyageEnrollmentsByUser(1)),
    call("getVoyageEnrollmentsForGroupMembers", (m) =>
      m.getVoyageEnrollmentsForGroupMembers([1], [1]),
    ),
    call("getVoyageNodeCompletions", (m) => m.getVoyageNodeCompletions(1, 1)),
  ]),
  "voyage-explore-server": defineModule<
    typeof import("@/lib/requests/voyage-explore-server")
  >([
    call("getExploreVoyages", (m) => m.getExploreVoyages()),
    call("getUserCompletedVoyageNodeIds", (m) =>
      m.getUserCompletedVoyageNodeIds(1),
    ),
  ]),
  "voyage-enrollment": defineModule<
    typeof import("@/lib/requests/voyage-enrollment")
  >([
    call(
      "claimNodeForUser",
      (m) => m.claimNodeForUser(1, 1),
      routes([
        [
          "GET",
          /^\/voyage-nodes$/,
          list(
            ent(1, {
              label: "Node",
              nodeType: "droplet",
              claimStatus: "unclaimed",
              voyage: { data: ent(1, { name: "Voyage" }) },
            }),
          ),
        ],
      ]),
    ),
  ]),
};

const WRITE = "write: not in curated set";
const REVIEW_WORKFLOW = "custom review-workflow route (ODY-804)";

/** Exports that make no captured Strapi call, with the reason. */
export const SKIPPED: Record<string, Record<string, string>> = {
  "mentor-chats": {
    listMentorChats:
      "service-token routes, covered by testing/requests (ODY-937)",
    getMentorChat:
      "service-token routes, covered by testing/requests (ODY-937)",
    deleteMentorChat: WRITE,
    deleteAllMentorChats: WRITE,
  },
  "droplet-rating": { updateDropletAverageRating: WRITE },
  "droplet-badge": {
    getPickedBadges:
      "custom route GET /droplet-badges/picked, not a v4 entry (ODY-987)",
    getBadgeOptions:
      "custom route GET /droplet-badges/options, not a v4 entry (ODY-987)",
    saveBadgeOptions:
      "custom route POST /droplet-badges/options, not a v4 entry (ODY-987)",
    pickBadge:
      "custom route POST /droplet-badges/pick, not a v4 entry (ODY-987)",
    storeBadgeOptions:
      "custom route POST /droplet-badges/options, no cache flush (ODY-1045)",
    storeBadgePick:
      "custom route POST /droplet-badges/pick, no cache flush (ODY-1045)",
  },
  "mentor-feedback": {
    saveMentorFeedback:
      "custom route POST /mentor-feedbacks/record, not a v4 entry (ODY-890)",
  },
  "quiz-attempts-recent": {
    getRecentQuizAttempts:
      "service-token route GET /quiz-attempts/recent, covered by testing/requests (ODY-939)",
  },
  "quiz-attempt": {
    recordQuizAttempt:
      "custom route POST /quiz-attempts/record, not a v4 entry (ODY-939)",
  },
  "authorized-user": {
    createAuthorizedUser: WRITE,
    createBatchAuthorizedUsers: WRITE,
    deleteAuthorizedUser: WRITE,
  },
  dataset: { createDataset: WRITE, deleteDataset: WRITE },
  droplet: {
    updateDropletFunFact: WRITE,
    deepDeleteDroplet: "custom deep-delete route (ODY-211)",
    togglePresentationEnabled: WRITE,
    archiveDroplet: WRITE,
    setDropletHidden: WRITE,
    createNewTag: WRITE,
    updateDropletLearningObjective: WRITE,
    publishDraftToOriginal: "custom publish-edit route (ODY-800)",
  },
  enrollment: {
    changeEnrollmentRating: WRITE,
    updateEnrollmentFirstTime: WRITE,
    createEnrollmentFromEmail: WRITE,
    deleteEnrollment: WRITE,
    recordMissingCompletion: WRITE,
    updateCompletionDate: WRITE,
    getCompletedDropletsForUser:
      "gate, then the getEnrollmentsByAuthorizedUser read captured under enrollment-server (ODY-507)",
  },
  "enrollment-server": {
    createEnrollmentDirect: WRITE,
    enrollmentRef: "pure helper, no Strapi call",
    putEnrollment: WRITE,
    recordVoyageSteps: WRITE,
  },
  feed: {
    createPlaylistAnnouncement: WRITE,
    createGroupAnnouncement: WRITE,
    createDropletAnnouncement: WRITE,
    createWelcomeAnnouncements: WRITE,
    createSystemBroadcast: WRITE,
    markAnnouncementRead: WRITE,
    markAnnouncementUnread: WRITE,
  },
  friends: {
    acceptFriendRequest: WRITE,
    sendFriendRequest: WRITE,
    rejectFriendRequest: WRITE,
    cancelFriendRequest: WRITE,
    unblockUser: WRITE,
    BlockUser: WRITE,
    removeFriend: WRITE,
  },
  groups: {
    refreshUserGroups: WRITE,
    updateGroupMembers: WRITE,
    addGroupMembers: WRITE,
    removeGroupMembers: WRITE,
    changeGroupMemberRole: WRITE,
    enrollUsers: WRITE,
    assignPlaylistDueDate: WRITE,
    deleteGroup: WRITE,
    archiveGroup: WRITE,
    setGroupArchivedForMe: WRITE,
  },
  highlights: { deleteHighlight: WRITE, updateHighlight: WRITE },
  "lesson-delete": { deleteLessonRecord: WRITE },
  "lesson-lock": {
    getCurrentAuthorizedUserId:
      "delegates to getAuthorizedUserByEmail (captured)",
    acquireLessonLock: "custom lock routes (plan V7)",
    releaseLessonLock: "custom lock routes (plan V7)",
    heartbeatLessonLock: "custom lock routes (plan V7)",
    getLessonLockStatus: "custom lock routes (plan V7)",
  },
  lesson: {
    markLessonAsComplete: WRITE,
    deleteLesson: WRITE,
    revalidateLesson: "cache revalidation only, no Strapi call",
  },
  notes: {
    updateNoteContent: WRITE,
    updateNotePosition: WRITE,
    deleteNote: WRITE,
  },
  "playlist-enrollment": {
    togglePlaylistEnrollment: WRITE,
  },
  "playlist-enrollment-server": {
    enrollInPlaylist: WRITE,
  },
  playlist: {
    deletePlaylist: WRITE,
    archivePlaylist: WRITE,
  },
  posthog: {
    fetchDailyActiveUsers: "PostHog only, no Strapi",
    fetchWeeklyActiveUsers: "PostHog only, no Strapi",
    fetchUniquePageview: "PostHog only, no Strapi",
    fetchWeeklyNewUsers: "PostHog only, no Strapi",
    fetchLessonScrollDepth: "PostHog only, no Strapi",
    fetchAvgSessionDuration: "PostHog only, no Strapi",
  },
  "ai-scoring": {
    startAiScoring: "custom ai-scoring-run start route (ODY-814)",
  },
  "ai-scoring-prompt": {
    saveAiScoringPrompt: "custom ai-scoring-setting prompt route (ODY-898)",
  },
  recommendations: { dismissRecommendation: WRITE },
  "overview-scan": {
    runOverviewScan: WRITE,
    dismissScanFlag: WRITE,
    undoScanFlagDismissal: WRITE,
  },
  reviews: {
    getReviewChanges:
      "custom review-changes route, covered by testing/requests (ODY-1004)",
    saveReviewScore: "custom review-score upsert route (ODY-803)",
    acceptAiScores: "custom review-score accept-ai route (ODY-803)",
    unconfirmScores: "custom review-score unconfirm route (ODY-805)",
    submitForReview: REVIEW_WORKFLOW,
    withdrawFromReview: REVIEW_WORKFLOW,
    sendFeedback: REVIEW_WORKFLOW,
    publishWithReview: REVIEW_WORKFLOW,
  },
  reminders: {
    checkMyReminder: "custom raise-reminder route (ODY-931)",
    snoozeReminder: WRITE,
    muteReminder: WRITE,
    undoReminder: WRITE,
  },
  "user-activity": { getUserActivity: "PostHog only, no Strapi" },
  voyage: {
    publishVoyage: WRITE,
    updateVoyageWithNodes: WRITE,
    deleteVoyage: WRITE,
    archiveVoyage: WRITE,
  },
  "voyage-enrollment": {
    enrollInVoyage: WRITE,
    unenrollFromVoyage: WRITE,
    markVoyageNodeComplete: WRITE,
    claimVoyageDropletNode: WRITE,
    unclaimVoyageDropletNode: WRITE,
  },
  "voyage-enrollment-server": {
    enrollInVoyageDirect: WRITE,
    checkAndCompleteVoyageNode: WRITE,
    checkDropletVoyageNode: WRITE,
    checkPlaylistVoyageNode: WRITE,
    recordFinishedVoyageNodes: WRITE,
    recordVoyageNodeCompletion: WRITE,
    putCompletionPercentage: WRITE,
    nodeDropletIds: "pure helper, no Strapi call",
  },
};
