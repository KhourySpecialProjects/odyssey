# Data Fetching & Caching

## fetchAPI — The Single Entry Point

All Strapi GET requests on the frontend go through `fetchAPI()` in `frontend/lib/utils.ts`. It handles query string building, auth headers, response flattening, and cache configuration in one function.

```typescript
const droplets = await fetchAPI<Droplet[]>("/droplets", {
  urlParams: {
    filters: { status: { $eq: "published" } },
    populate: { tags: true, lessons: { fields: ["name", "slug"] } },
    sort: ["name:asc"],
    pagination: { pageSize: 25 },
  },
  next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
});
```

**What fetchAPI does internally:**

1. Serializes `urlParams` with `qs.stringify()` (handles nested Strapi filter/populate syntax)
2. Adds `Authorization: Bearer ${STRAPI_ACCESS_TOKEN}` header
3. Adds `Content-Type: application/json`
4. Spreads `STRAPI_RESPONSE_FORMAT_HEADER` (`Strapi-Response-Format: v4`)
5. Passes `next` or `cache` option to the underlying `fetch()` call
6. Calls `flattenAttributes()` on `data.data` by default (set `flattenResponse: false` to skip and keep `meta`)
7. Throws on non-2xx responses with status code in the error message

### Strapi v5 response format

- Every request to Strapi sends `Strapi-Response-Format: v4`, so v5 answers `{ data: { id, documentId, attributes } }` and `flattenAttributes` works unchanged. It keeps the top-level `documentId`.
- `fetchAPI` adds the header. Raw `fetch()` calls and `frontend/scripts/migrate-*.ts` must spread `STRAPI_RESPONSE_FORMAT_HEADER` (`lib/utils.ts`). Guard: `testing/lib/strapi-response-format-guard.test.ts`.
- The header changes the shape only. Numeric single-entry URLs still 404 and unknown keys still 400.
- Core DELETE returns an empty 204, even for a missing documentId. Read it with `readJsonOrNull` (`lib/strapi-response.ts`); tests use `makeEmptyResponse(204)`.

### The cache/next Mutual Exclusion Rule

In Next.js 15, the `cache` and `next` options on `fetch()` are **mutually exclusive**. Passing both causes Next.js to silently ignore both — no error, no warning, just broken caching.

```typescript
// CORRECT — cached with tags
fetchAPI("/droplets", {
  next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
});

// CORRECT — uncached
fetchAPI("/droplets", { cache: "no-store" });

// BROKEN — both options present, Next.js ignores both silently
fetchAPI("/droplets", {
  cache: "force-cache",
  next: { tags: [CACHE_TAGS.droplets] },
});
```

`fetchAPI()` includes a dev-only guard that throws an explicit error if both options are passed (only in `NODE_ENV=development`).

## Request Functions

Roughly one file per content type in `frontend/lib/requests/` (main ones below; `ls` for the rest, e.g. overview scans, Mentor, streaks, badges):

```
requests/
├── analytics.ts              Analytics data aggregation
├── authorized-user.ts        User CRUD, batch creation, profile updates
├── authorized-user-roles.ts  Role lookups
├── cached.ts                 React cache() wrappers for deduplication
├── data.ts                   General data utilities
├── droplet.ts                Droplet CRUD, search, filtering
├── enrollment.ts             Enrollment creation, completion, rating (guarded actions)
├── enrollment-server.ts      Server-only enrollment reads and helpers (no auth)
├── enrollment-populates.ts   Reusable populate presets for enrollments
├── feed.ts                   Announcement queries
├── friends.ts                Friendship management
├── galleries.ts              Gallery queries
├── groups.ts                 Group CRUD, membership
├── highlights.ts             Text highlight creation/deletion
├── lesson.ts                 Lesson CRUD, ordering
├── notes.ts                  Note creation, positioning
├── playlist.ts               Playlist CRUD, enrollment
├── playlist-enrollment.ts    Playlist-specific enrollment logic
├── posthog.ts                PostHog event helpers
├── reviews.ts                Review workflow, comments, scores, Scorecard panel
├── tag.ts                    Tag CRUD
├── user-activity.ts          Activity tracking
├── user-populates.ts         Reusable populate presets for users
├── voyage.ts                 Voyage CRUD and nodes
└── voyage-enrollment.ts      Voyage enrollment and node claims
```

Every request function calls `fetchAPI()`. The pattern:

```typescript
export async function getDropletBySlug(slug: string): Promise<Droplet | null> {
  const droplets = await fetchAPI<Droplet[]>("/droplets", {
    urlParams: {
      filters: { slug: { $eq: slug } },
      populate: {
        /* fields needed for this view */
      },
    },
    next: { tags: [CACHE_TAGS.droplets], revalidate: 900 },
  });
  return droplets?.[0] ?? null;
}
```

### Populate Presets

Common populate configurations are extracted into dedicated files to avoid duplication:

- `enrollment-populates.ts` — Presets: `minimal` (just IDs), `withLessonIds` (includes viewedLessons), `dashboard` (includes droplet name/slug/lessons for progress display), `hero` (the /home hero card), `favorites` (includes droplet with tags)
- `user-populates.ts` — Presets for user data at different detail levels

Import and spread these into `urlParams.populate` instead of duplicating populate objects.

## Per-Request Deduplication

`frontend/lib/requests/cached.ts` wraps common request functions with React's `cache()`:

```typescript
import { cache } from "react";

export const getCachedUser = cache((email: string) =>
  getAuthorizedUserByEmail(email, USER_POPULATES.profile, CACHE_TAGS.users),
);

export const getCachedEnrollments = cache((authorizedUserId: number) =>
  getEnrollmentsByAuthorizedUser(authorizedUserId),
);

export const getCachedDropletBySlug = cache((slug: string) =>
  getDropletBySlug(slug, {
    populate: {
      /* … */
    },
  }),
);
```

**What `cache()` does:** Deduplicates identical calls within a single server render. If three Server Components on the same page all call `getCachedUser(email)`, Strapi is hit once. The cache lasts for the duration of one HTTP request — not across requests.

**When to use cached wrappers:** In Server Components where the same data is needed by multiple components in the same render tree. Don't use them in Server Actions or API routes.

## Cache Invalidation

### Tag System

All cache tags are defined in `frontend/lib/cache-tags.ts`. Two scoping levels:

**Global tags** — shared across all users:

- `CACHE_TAGS.droplets`, `CACHE_TAGS.playlists`, `CACHE_TAGS.voyages`, `CACHE_TAGS.authors`, `CACHE_TAGS.lesson`, `CACHE_TAGS.datasets`
- `CACHE_TAGS.announcements`, `CACHE_TAGS.tags`, `CACHE_TAGS.reports`
- `CACHE_TAGS.accessRequests`, `CACHE_TAGS.creationRequests`
- `CACHE_TAGS.allGroups`, `CACHE_TAGS.allDueDates`, `CACHE_TAGS.allEnrollments`, `CACHE_TAGS.allVoyageEnrollments`
- `CACHE_TAGS.users`, `CACHE_TAGS.allUserContent`, `CACHE_TAGS.allUserDashboards`
- `CACHE_TAGS.dropletBadges` (900s), `CACHE_TAGS.mentorSetting` (60s), `CACHE_TAGS.coCompletion` (3600s)

**Per-user tags** — scoped to individual users (functions that return a string):

- `CACHE_TAGS.enrollments(userId)` → `"enrollments-{userId}"`
- `CACHE_TAGS.friendships(userId)` → `"friendships-{userId}"`
- `CACHE_TAGS.notes(userId)` → `"notes-{userId}"`
- `CACHE_TAGS.highlights(userId)` → `"highlights-{userId}"`
- `CACHE_TAGS.learnerProfile(userId)` → `"learner-profile-{userId}"`
- `CACHE_TAGS.recommendations(userId)` → `"recommendations-{userId}"`
- Also `user(email)`, `userSocial`, `userContent`, `userDashboard`, `userFeed`, `userGroups`, `voyageEnrollments`, `favorites`, `streak` and `mentorChats`, all keyed by user id except `user(email)`

Per-droplet: `CACHE_TAGS.review(dropletId)` → `"review-{dropletId}"` (read by `getReviewForDroplet` and `getMyReview`, invalidated by the `lib/requests/reviews.ts` writes), plus `overviewScan(dropletId)` and `dropletBadge(dropletId)`.

### Invalidation Pattern

Every Server Action that mutates data must call `revalidateTag()`:

```typescript
// In a Server Action (lib/actions.ts)
export async function completeLesson(
  enrollmentId: number,
  lessonId: number,
  userId: number,
) {
  // ... mutation logic ...
  revalidateTag(CACHE_TAGS.enrollments(userId)); // per-user cache
  revalidateTag(CACHE_TAGS.droplets); // global cache (if completion affects display)
}
```

**Rules:**

- Never hardcode tag strings — always use `CACHE_TAGS` constants
- Per-user mutations invalidate the per-user tag (e.g., `enrollments(userId)`)
- Content mutations that affect all users also invalidate the global tag (e.g., `CACHE_TAGS.allEnrollments`)
- See the full invalidation matrix in the docblock at the top of `cache-tags.ts`

### Reminder check (ODY-931)

`FeedClient` (the My Feed list, not its Suspense fallback) calls the `checkMyReminder` action once per mount, when not pending (after load when the page was not seeded, on mount when it was). It reads the learner's data with `cache: "no-store"`, may raise one reminder through Strapi, and on `raised: true` calls `revalidateTag(CACHE_TAGS.userFeed(userId))`. The client then refetches the list silently, which also recounts the badge. There is no `router.refresh()`: the action's revalidation already refreshes the layout's server count. Strapi-written rows can't clear Next's cache (ODY-474), which is why the raise goes through a Next action.

Locally, `/api/dev/reminders` (needs `NODE_ENV=development` and `ENABLE_REMINDER_TEST_CLOCK=true`) previews or raises as of `?at=<ISO with Z or an offset>` (`+09:00` works as typed, or as `%2B09:00`). A future `at` pins your local reminders until that date: real loads answer `today` and the gap blocks the next. Reset by editing the row's `firstCreated` in the local database.

The reminder actions (`snoozeReminder`, `muteReminder`, `undoReminder`) and the clear on a new lesson view (`clearReminderOnProgress`) all call `revalidateTag(CACHE_TAGS.userFeed(userId))`. The actions use `withAuth` plus `assertOwner` with no admin bypass. `markAnnouncementUnread` also clears snooze and mute on a reminder (through `writeReminderState`); it is guarded by the feed visibility check, not `assertOwner`, because only the owner can see a reminder.

### Default Revalidation Times

- Most content: 900 seconds (15 minutes)
- Tags: 3600 seconds (1 hour) — tags change rarely
- Uncached fetches (`cache: "no-store"`): used for data that must be fresh on every load (e.g., real-time enrollment status during lesson completion)
- **Review replies and `getThreadStamp` (ODY-881):** always `cache: "no-store"`. Replies change from other users' sessions, and `revalidateTag` only clears the Next instance that served the write, so a cache would show stale threads. Top-level comments and reviews keep their `CACHE_TAGS.review(id)` cache.

## Strapi Query Patterns with qs

The `qs` library serializes nested JavaScript objects into Strapi's query string format:

```typescript
import qs from "qs";

// Filtering
{ filters: { status: { $eq: "published" }, type: { $in: ["knowledge", "skill"] } } }

// Nested relation filtering
{ filters: { tags: { name: { $containsi: "python" } } } }

// Populate with field selection
{ populate: { lessons: { fields: ["name", "slug", "orderIndex"] } } }

// Deep populate
{ populate: { lessons: { populate: { notes: true } } } }

// Sorting
{ sort: ["name:asc", "createdAt:desc"] }

// Pagination
{ pagination: { page: 1, pageSize: 25 } }
// or
{ pagination: { start: 0, limit: 25 } }

// Dynamic zone: nested populate needs `on` per component (lib/requests/lesson-populates.ts)
{ populate: { blocks: { on: { "droplets.quiz": { populate: ["questions"] }, "droplets.generic": true } } } }
```

`fetchAPI()` passes `urlParams` directly to `qs.stringify()` with `encodeValuesOnly: true`. The `qs` library handles the Strapi bracket notation (`filters[status][$eq]=published`) automatically.

## Single entries and relations on Strapi v5

Single-entry REST routes (`/api/droplets/:id`) and relation writes only accept a `documentId`. A numeric id returns 404. Callers still hold numeric ids (fetched data, the session, FormData), so `lib/strapi-document-id.ts` converts them. It is a plain server module, not `"use server"`; never import it from a client component.

- **Single-entry URLs:** build them with `await strapiEntryUrl("droplets", ref, query?)`. For `fetchAPI` paths use `` `/droplets/${await resolveDocumentId("droplets", id)}` ``. `ref` can be a number, a documentId, or the entity itself. Passing an entity that has `documentId` skips the lookup, but only for entities your own server code fetched (see the next bullet). A documentId must match `/^[A-Za-z0-9]+$/`; anything else throws `InvalidEntryRefError`.
- **Relation writes:** every relation value in a POST/PUT body (`connect`, `disconnect`, `set`, or shorthand like `droplet: id`) must be a documentId. Use `entity.documentId` when you have the entity, otherwise `resolveDocumentIds("<target collection>", ids)`. Components and their `id`s are not relations.
- **Exported Server Actions must not trust a client `documentId`:** in every exported function of a `"use server"` file, all arguments are untrusted, and documentIds are not secret (every entity sent to a client carries one). A `documentId` may only be used if it came from a server-side fetch in the same call. For anything that arrived as an argument (including nested objects and arrays such as `data.droplets` or `group.members`), pass only the numeric id: `x.id` or `{ id: x.id }`. When the action already fetched the entity for an auth, ownership or duplicate check, write to that fetched entity so the check and the write always hit the same row. Otherwise a user can pass `{ id: <their own>, documentId: <someone else's> }`, pass the check on their own row, and write to the other. Non-exported helpers and server-to-server calls may pass fetched entities.
- **Ids are stable across the v5 boot.** The session `documentId` is optional, because old JWTs don't have it. After a re-run migration the documentIds are regenerated, so restart the frontend to clear its in-process lookup cache.
- **Filters on `id` are fine:** `filters[id][$eq]=5` still works. Plain reads by id should use the filter, since it needs no lookup.
- **Rendering paths:** don't call the helper while a page renders or inside `unstable_cache` or `cached.ts`. Its lookup uses `cache: "no-store"`, which makes static routes dynamic. Use an `id` filter there.
- **Not found:** the helper throws `StrapiEntryNotFoundError`. Invalid refs (null, NaN, `""`) throw `InvalidEntryRefError`, a subclass. Handle both as you would a Strapi 404.
- **Lock routes:** `/lessons/:id/lock*` accept a numeric id or a documentId since ODY-606. `lesson-lock.ts` still sends numeric ids.
- **Guard:** `testing/lib/strapi-entry-url-guard.test.ts` fails on raw-id single-entry URLs and lists each `file:line`.

Test conventions:

- `jest.setup.ts` mocks the helper globally with fake documentIds (`5` becomes `"doc5"`, an entity gives its `documentId`), so assert `/api/droplets/doc5` and `connect: ["doc5"]`. A test that sees a bare numeric id has found a missed conversion. The mapping lives in `lib/testing/document-id-mock.ts`; call `installDocumentIdMock()` after `jest.resetAllMocks()`. `strapi-document-id.test.ts` calls `jest.unmock` to test the real module.
- A test file that calls `jest.resetAllMocks()` wipes that mock and must re-install the identity implementation in `beforeEach`. See `droplet-coverage.test.ts`, `groups.test.js` and `voyage-branches.test.ts`.

## Fetching user-supplied URLs

A URL a creator typed (a lesson link, an image, a video, a dataset file) is requested from inside Odyssey's AWS network, so a plain request is server-side request forgery: it can reach `169.254.169.254` (AWS metadata), Strapi or `localhost`.

- **Only `lib/overview-scan/network.ts` may request such a URL** (ODY-789). Use `createSafeFetcher()` (once per scan) or `checkUrls()`. Never use `fetch` for it: the fetcher checks the address inside the socket's own DNS lookup, re-checks every redirect, and never reads a body.
- **Server only.** It starts with `import "server-only"`. Never export it from a `"use server"` file, or wrap it in an action without auth and a rate limit: it would be an open proxy.
- **Rules and types import it with `import type`**, so they never load `node:http`.
- **Results:** `loaded`, `broken` (4xx/5xx, or `status: null` when the host doesn't exist), `refused` (bad scheme, not a URL, or a private address) and `unchecked` (timeout, the scan's 20 s budget, 429, too many redirects, network errors). `fetchUrl` never rejects.
- **Overview scan rules** (`lib/overview-scan/rules/`, ODY-793) take `fetchUrl` as an argument and never create a fetcher. A URL that couldn't be checked is an `"unknown"` flag (gray), never `"warn"`. Rules fetch all their URLs at once (`Promise.all`) and report in document order; the fetcher's queue and budget bound the network. Odyssey's own pages, `mailto:` and `tel:` links aren't fetched, and relative file URLs (local `/uploads/`) are reported as couldn't check.
- **Running a scan** (ODY-790): read the droplet and its lessons fresh, then call `buildScanDocument(droplet, lessons)` (`lib/overview-scan/snapshot.ts`) and `runChecks(doc, CHECKS, fetchUrl)` (`run.ts`, `checks.ts`). `ScanSourceDroplet` lists the droplet fields to populate, and lessons go in the order a learner takes them. The snapshot reads BlockNote `blocksV2` directly, never through `convertBlockNoteToV1Blocks`, which drops image captions. A rule that throws is reported as couldn't check. Change `RULES_VERSION` in `config.ts` whenever a rule or a limit changes.
- **`CHECKS` is server only** (ODY-791): the content checks' spell-check (`spelling.ts`, typo-js's en_US dictionary plus `CONFIG.techWords`) reads its dictionary from `node_modules` relative to `process.cwd()`. A page that lists the checks imports `CHECKS` in a Server Component and passes the titles and rule texts to its client components. Swear words and slurs come from obscenity's English list; `CONFIG.swearAllowWords` lets through words it wrongly matches ("cockpit"). Words in a block's `inlineCode` aren't spell-checked.

## Mentor usage

The route that calls the model for Mentor (ODY-884) must call `checkMentorAllowance` before it and `recordMentorUsage` once after, both from `lib/mentor/usage.ts` (server only, not a `"use server"` file; the contract is in its types). Users with no staff role get the `student` tier in `lib/import/rate-limiter.ts`, which copies `creator-editor`'s limits for every action except `mentor`.

A saved-reply hit (ODY-967: a lesson summary or a wrong pick's quiz explanation found in the store) runs `checkMentorAccess` instead of `checkMentorAllowance` and writes no usage row, because no model is called. Only Mentor's switch and the pilot can refuse it. Its store reads (`lib/mentor/cached-reply-store.ts`) are `no-store` with no cache tag. Each hit still writes a chat row, so the route also takes a slot from the `mentor-saved` bucket (60 an hour per ECS task, `lib/import/rate-limiter.ts`) and refuses over it like the live burst guard (429 `rate_limited`); misses never touch that bucket. A quiz hint takes the same path but is never saved to a chat. A hint is stored only when `MentorCompleted.check === "passed"` (ODY-972's give-away check); until 972 sets `check`, no hint is stored. When ODY-972 starts setting `check: "passed"`, it must also add its check version to the hint hash (`{ promptVersion, checkVersion, params }`), so a stricter check gives new keys. Replaying without re-checking is safe only because of that.

## Recommendations (ODY-957)

`getRecommendations` (`lib/recommendations/`) is server-only. It ranks in memory from one shared candidate read (tag `droplets`) plus per-student reads, so there is no result cache to invalidate. Freshness comes from the input tags: `enrollments(id)` (enroll, finish, archive), `voyageEnrollments(id)`, `voyages` and `playlists` (the voyage read carries both, since playlist nodes expand through the playlist), `learnerProfile(id)` (quiz save) and `recommendations(id)` (dismissals). A new enrollment write needs only its usual `enrollments(id)` revalidate. Exclusion ids are removed in memory and never go in a URL. Rule 3 (co-completion, ODY-962) reads the global `co-completion` tag with `revalidate: 3600` and no `revalidateTag` call. Once the hour is up, the next request still gets the cached counts while Next refreshes them in the background, and a failed refresh keeps the old counts, so they can be older than an hour. Rule 5 (popular, ODY-976) sorts by the same read's `completions` (same tag, same freshness), then rating, name and id. Its reason line is "Popular on Odyssey" for a droplet with a count, else "Top rated on Odyssey" if rated, else "Something new to try". `getCoCompletion()` returns `{ pairs, completions }`, and a failed read falls back to the rating order. The student's own exclusions stay immediate.

## Common Mistakes

1. **Using both `cache` and `next` on fetchAPI** — Next.js silently ignores both. Use one or the other.
2. **Forgetting `flattenAttributes()` on raw fetch responses** — Server Actions use raw `fetch()` for PUT/POST/DELETE. The response is wrapped in Strapi's `{ data: { attributes: {} } }` format. Call `flattenAttributes()` manually, and spread `STRAPI_RESPONSE_FORMAT_HEADER` into the headers (without it v5 answers flat and `flattenAttributes` breaks).
3. **Hardcoding cache tag strings** — Use `CACHE_TAGS` constants. Hardcoded strings won't be found by grep when debugging invalidation issues.
4. **Forgetting `revalidateTag()` after mutations** — The cache serves stale data until explicitly invalidated. Every mutation needs corresponding tag invalidation.
5. **Over-populating queries** — Only populate relations you actually render. Deep populates with `{ populate: "*" }` pull the entire relation graph and are expensive.
6. **Using `getCachedX()` in Server Actions** — React `cache()` only deduplicates within a single render. In Server Actions, call the underlying request function directly.
7. **Raw list fetch without pagination** — REST `defaultLimit` is 25, so the result silently caps at 25 rows (ODY-720). Send `pagination` explicitly.
