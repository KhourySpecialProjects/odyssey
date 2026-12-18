# Server Action Auth

## Every export is an endpoint

Every exported function in a `"use server"` file is a public POST endpoint. Anyone with a session — or anyone at all, for role-less checks — can call it directly with arbitrary arguments, bypassing any page or layout gate. Every export needs its own check.

## Pick your guard

- **`withAuth`** (`lib/auth/guards.ts`) — for actions shaped `{ ok, error, data }`. Runs `requireRole` and only calls the handler on success.

  ```ts
  export async function togglePresentationEnabled(
    dropletId: number,
    enabled: boolean,
  ) {
    return withAuth([], async (user) => {
      const droplet = await getDropletById(dropletId, {
        fields: ["id"],
        populate: { authorized_users: { fields: ["id"] } },
      });
      const owner = assertOwner(
        droplet?.authorized_users?.map((u) => u.id),
        user,
      );
      if (!owner.ok) return { ok: false, error: owner.error, data: null };
      return applyDropletUpdate(
        dropletId,
        { presentationEnabled: enabled },
        { regenerateSlug: false },
      );
    });
  }
  ```

- **Otherwise, call `requireRole` directly** and map `gate.error` yourself.

  ```ts
  export async function setDropletHidden(dropletId: number, hidden: boolean) {
    const gate = await requireRole([]);
    if (!gate.ok) return { success: false, error: gate.error };
    // ...
  }
  ```

- **`assertOwner`** — for record ownership. `bypassRoles` defaults to `[SysAdmin]` only; pass `[]` for no bypass at all. It returns a result and never throws.
- **Never re-export `withAuth` from a `"use server"` file** — the re-export itself becomes a public action.
- **Constants in a `"use server"` file must not be exported** (e.g. `CLAIM_BYPASS_ROLES` in `voyage-enrollment.ts`) — the guard test only allows exported function declarations.

## Caller identity

- The caller's id always comes from `gate.user.id`, never from a client-supplied argument.
- A client-supplied user id is a _target_, not the caller — check it with `assertOwner`, as `claimNodeForUser` does:

  ```ts
  const self = assertOwner(userId, user, { bypassRoles: CLAIM_BYPASS_ROLES });
  if (!self.ok) return { ok: false, error: self.error, data: null };
  ```

- Never use a client-supplied `documentId` (including on nested objects and arrays). Pass `x.id` to `strapiEntryUrl` / `resolveDocumentId(s)`, or write to the entity the action itself fetched for its check. See `data-fetching.md`, "Single entries and relations on Strapi v5".
- `gate.user.documentId` comes from Strapi (not the client or session), so pass `{ id, documentId }` from the gate user (not just `gate.user.id`) to `strapiEntryUrl` to skip the lookup. It is optional; the numeric `id` still resolves.
- `recordQuizAttempt` (ODY-939) takes no user id at all: a strict Zod schema rejects one, and the POST always carries `gate.user.id`.
- `getAuthorizedUserId` (`lib/auth/current-user-id.ts`) is for Server _Components_, not Server Actions (ODY-555).

## Error codes

`"unauthenticated"` or `"forbidden"` from the gate, plus `"in_review"` (`REVIEW_FROZEN_ERROR` in `lib/review-roles.ts`) when the droplet is frozen for the caller. The lesson editor, `useDropletUpdate` and the fun fact generator read `"in_review"` to show the freeze message; nothing else reads the error text. The review checks can also return `"Not Found"` and `"Could not verify edit access."` (a failed lookup fails closed).

## Enrollment actions (ODY-507)

- `lib/requests/enrollment.ts`, `voyage-enrollment.ts` and `playlist-enrollment.ts` hold only guarded actions. Every write is the session user's: no user id comes from the client, and a write on an existing enrollment loads it and checks `assertOwner(enrollment.authorizedUser.id, gate.user, { bypassRoles: [] })` (no admin bypass).
- `enrollment-server.ts`, `voyage-enrollment-server.ts` and `playlist-enrollment-server.ts` are `import "server-only"`, not `"use server"`. They hold the reads that take a user id or Strapi query options, the `*Direct` enrollment helpers (`createEnrollmentDirect`, `enrollInVoyageDirect`, `enrollInPlaylist`, used by group enrollment) and shared write helpers. They do no auth: check before calling, and never import them from a client component.
- A client that needs another user's data gets a narrow guarded action with a fixed query (`getCompletedDropletsForUser`).

## Overview scan

`runOverviewScan` and `getLatestOverviewScan` (ODY-794) let in an author or a System Admin, Faculty or Content Editor, and ignore the review freeze, since a scan never writes the droplet. A refused caller costs one fresh ownership read and no rate-limit slot.

Dismissals (ODY-905): `getScanDismissals`, `dismissScanFlag` and `undoScanFlagDismissal` let in the same callers (`withAuth([])`, then the shared fresh ownership read, which also reads `inReview`). Reading ignores the freeze. Writing then applies `isFrozenFor`: while the droplet is in review its authors get `in_review`, so they can't clear the scan before the reviewer reads it. A non-author System Admin or Content Editor (the reviewer) can dismiss and undo. A non-author Faculty member can only outside review. `getScanDismissals` returns `canDismiss` from the same rule. `dismissScanFlag` saves a flag only if it is in the droplet's latest scan (`stale` otherwise), so the table holds real flags. Dismissing twice is a no-op, and Undo deletes every matching row. The key is checked by `scanFlagKeySchema` (`lib/validations/overview-scan.ts`), and the documentIds come from the server, never the client. There's no rate limit: these are cheap writes open only to people who can scan.

## Badge options (ODY-989)

`generateBadgeOptions` lets in an author of the droplet or a System Admin (`requireRole([])`, then `assertOwner` with the default bypass, so Content Editors and Faculty who aren't authors get `forbidden`). It checks the droplet whose id was passed, so ODY-992's live-copy flow works on the live id. Reading stored options works during review; generating (no stored options, or `regenerate`) returns `in_review` to everyone while the droplet is in review, non-author System Admins included, because the badge is the authors' pick. The `badge` rate-limit tier is used only once Claude is about to run, and a cache hit, a picked badge, a droplet in review or `ENABLE_BADGE_AI` off use no slot.

## Review freeze

While a droplet is in review, every one of its authors (any role, System Admin included) can read the draft but not change, review or publish it. Only a reviewer who isn't an author reviews it. Editing reopens when the reviewer sends feedback, when it's published, or when an author withdraws it (`withdrawFromReview`).

- `lib/review-roles.ts` is client-safe (imports only `@/lib/globals`). `isReviewerFor(roles, inReview, isAuthor)` and `isFrozenFor(...)` are used by the sidebar and the server. Reviewer roles are System Admin and Content Editor (ODY-798, 2026-10-26). Not in review, a System Admin or Faculty author publishes their own droplet directly; nobody publishes someone else's without a review, so a reviewer can't publish a draft its creator withdrew (ODY-860). Known gap: an author can Withdraw and then publish; see the ODY-810 PR notes.
- `lib/auth/review-freeze.ts` is server only and not a `"use server"` file. It reads the droplet fresh (`cache: "no-store"`, by numeric id through the list endpoint, through the lesson's or dataset's droplet where needed) and returns results; it never throws, so it is safe inside `withAuth` handlers. Entry points: `checkDropletContentWrite`, `checkLessonWrite`, `checkDatasetWrite`, `checkDropletUpdate`, `checkPublishDraft` and `getLessonReviewState`.
- Write rights are an author of the droplet, or System Admin or Content Editor (the same people the draft layout lets in). Faculty write only their own droplets. Something with no droplet is writable by System Admin only. A lesson in several droplets needs rights on all of them and is frozen if any is.
- `updateDroplet` refuses `inReview` and `afterReview` outright (ODY-804), and refuses `status` while in review. Outside review, `status` needs a reviewer; in review, only an unchanged `name` passes for an author.
- The four workflow actions in `lib/requests/reviews.ts` (`submitForReview`, `withdrawFromReview`, `sendFeedback`, `publishWithReview`) are the only way `inReview` changes from the app (Strapi's core `create` route and the admin still can; see the PR notes), and an in-review draft publishes only through `publishWithReview` (`checkPublishDraft` refuses it with `in_review`). They reuse `loadDropletForWrite` and `isReviewerFor`: Submit and Withdraw need an author (`assertOwner`, no bypass roles); Send and Publish need a System Admin or Content Editor and refuse authors (Strapi refuses them too: 403 maps to `forbidden`), and Send needs a non-blank note (`invalid_input` before any fetch). The route decides state (409 for a repeat or a published droplet). No `PENDING_AUTH` entries were added.
- `pickDropletBadge` (ODY-992) is `withAuth([])` plus an author or System Admin of the draft and, for an edit draft, of the live droplet (`assertOwner`, default bypass); it refuses everyone with `in_review` while the draft is in review, non-author System Admins included (the badge is the authors' pick); it saves on `originalDropletId ?? id`. The ribbon title is not editable.
- `getReviewForDroplet` is the shared feedback read for authors and non-author reviewers alike: only the latest sent/published review, confirmed scores, no AI fields (ODY-881). Write actions still gate on role alone (follow-up ODY-846).
- `replyToComment` (ODY-881): `withAuth([])`, then an author of the droplet (any role, no bypass) or a non-author reviewer. It refuses a reply target, a published droplet, a comment not yet sent (reviewers may target a carried copy on their open review) and a thread closed by a sent resolve. The reply attaches to the root comment and its review. `deleteComment` refuses a comment whose root has replies; `editComment` and `resolveComment` refuse replies. `resolveComment` letting any non-author reviewer resolve is intended.
- `editReply` and `deleteReply` (ODY-881): `withAuth([])`, then the caller must still have author or non-author reviewer access and be the reply's own author (`assertOwner`, no bypass). They refuse a top-level comment, a published droplet, a thread closed by a sent resolve, and (`conflict`) a later reply by someone else. The caller's own later replies don't block.
- `getThreadStamp` (ODY-881): `withAuth([])`, a read-only change-check for the thread refresh. One no-store query for the droplet's newest reply (raw, for the count), whose droplet authors give the `access` check (author or non-author reviewer, else `forbidden`). With no reply, a caller without a reviewer role costs one extra authors lookup.
- `deleteLessonRecord` (`lib/requests/lesson-delete.ts`, no `"use server"`) is the raw delete for server callers (`deepDeleteDroplet`, publish). The guarded `deleteLesson` action wraps it.
- `applyDropletUpdate` in `droplet.ts` is not exported and does no auth. Only call it from code that has already checked (`togglePresentationEnabled`, `setDropletHidden`, `updateDroplet`).
- `getLessonLockStatus` returns `review: { inReview, isReviewer } | null`, and `acquireLessonLock` refuses a frozen caller, so `useEditingLock` never takes the lock for an author during review.
- Tests mock `@/lib/auth/review-freeze` to `{ ok: true }` in files that don't care about auth (and set it again after any `jest.resetAllMocks()`).

## User directory and admin analytics (ODY-509)

- `lib/requests/authorized-user-server.ts` is `import "server-only"` and not a `"use server"` file, so nothing in it is an endpoint. It holds `getAuthorizedUserByEmail` (also what `requireRole` calls through `getCachedUser`, so it can't be gated), `getAuthorizedUsersByEmails`, `fetchAuthorizedUsers` (the full directory, for admin Server Components), `countAuthorizedUsers`, `fetchIsAuthorizedUser` (sign-in in `lib/auth/options.ts`) and the creator lists. Import from there, never from `authorized-user.ts`, in server code.
- `fetchContentCreators` and `fetchWebsiteCreators` feed the public `/contributors` and `/website-creators` pages and return `PublicCreator` fields only (no email, roles or account state).
- Client pickers use `searchAuthorizedUsers` (any session, 20 rows, fixed fields) and `fetchUserCards(ids)` (any session, max 200 ids) through `hooks/use-user-cards.ts`. They never load the whole directory.
- `resolveEmailsToUserIds` stays open to System Admin, Faculty and Content Creator: the group management page (`/g/management`, same three roles) calls it from the bulk-add dialog, and it creates User-role accounts. It now also needs at most 200 well-formed emails.
- `getAdminDashboardStats` and `getRetentionData` are System Admin only and throw on a refused caller. `getDropletAnalytics(dropletId)` lets in a System Admin or an author (`assertOwner`), reads the lessons from Strapi, and validates the id as a positive integer. `fetchLessonScrollDepth` refuses non-integer ids, since it pastes them into HogQL.

## Uploads, deletes and requests (ODY-510, `lib/actions.ts`)

- Image and file storage lives in `lib/storage/image-store.ts` (server-only, no auth). The sign-in photo sync calls it directly, since no session exists yet. `uploadImage` and `deleteImage` wrap it.
- `uploadImage`: `purpose=avatar` lets any signed-in user upload an image file. Otherwise an authoring role (System Admin, Content Creator, Content Editor, Faculty), plus write rights on `dropletId` when the form sends one (`create-lessons` does; the editor blocks have no droplet in scope). `deleteImage` is System Admin only: a file name carries no droplet, so ownership can't be checked (authors' editor clean-up just leaves an unused file).
- `uploadDataset(formData)` needs `dropletId` in the form and `deleteDataset(url, dropletId)` takes it; both check `checkDropletContentWrite`. `deleteDataset` also refuses a file that a dataset of another droplet points at.
- `saveNotebookContent`: authoring roles only, and `existingUrl` must be a `notebooks/<uuid>.ipynb` key. No code calls it and nothing ties a notebook to a droplet or enrollment, so ownership can't be checked yet.
- Access and creation request deletes and `fetchCreationRequests` are System Admin only. `createCreationRequest` and `fetchCreationRequestByUser()` use the session user (no id argument). `createAccessRequest` and `createBugReport` are public (zod-validated, rate-limited per caller address; a signed-in bug reporter is limited by email and the roles `requireRole` loaded).

## Groups (ODY-503)

`lib/requests/groups.ts` loads the group fresh from Strapi (`authorizeGroup`, ids only, `revalidate: 0`) and checks the session user with `assertOwner`: "manage" = creator, admins, managers; "read" = those plus members; a System Admin passes both. A missing group is `forbidden`.

- Writes (`updateGroup`, `deleteGroup`, `archiveGroup`, member changes, `enrollUsers`, due dates) need "manage". `createGroup` needs Faculty or System Admin and sets the creator from the session. Writes go to the loaded group's `documentId`.
- `enrollUsers`, `assignDropletDueDate`, `assignPlaylistDueDate`, `getGroupDueDate` and `getGroupDueDates` take a `groupId` and load the group on the server; due dates take an item id, not an object.
- `updateGroupMembers` only accepts the roles `members`, `managers` and `admins`: the role names a relation field.
- Reads (`getGroupBySlugV2`, `getGroupByID`, `getGroupDueDates`) need "read" and return null or empty otherwise. `getGroupBySlug` needs "manage". `getUserGroups`, `getManagedGroups` and `getUserDueDates` use the session user. None takes filters, populate or fields (`getUserDueDates` still takes `sort` and `fields`, scoped to the caller's own rows).
- Shapes: member changes, `createGroup`, `updateGroup`, `enrollUsers` and `deleteGroup` return `{ ok, error, data }`; due dates and `archiveGroup` return `{ success, error }`.

## Roles come from Strapi, and the dev persona override

- `requireRole` reads roles from Strapi (via `getCachedUser`, cached up to 900s), not the JWT — a role revoked in Strapi takes effect without re-login.
- Locally, with `ENABLE_DEV_ROLE_OVERRIDE=true` in `.env.local` _and_ `NODE_ENV=development`, the `dev-role-override` cookie raises or lowers the caller's roles for pages and actions alike. `id` and `email` are never overridden. It can't activate in a `next build`/`next start` image — `NODE_ENV` is always `production` there.

## Testing

Reference: `testing/requests/droplet-auth.test.ts` (`togglePresentationEnabled`, `setDropletHidden`), using `testing/helpers/server-action-auth.ts`'s `describeServerActionAuth`:

- `denial: { kind: "role", roles }` for a plain role gate, or `{ kind: "owner", nonOwner, roles? }` for ownership (`roles` defaults to `[]`).
- `mutations: () => [...]` is structural (`{ mock: { calls } }`) — `global.fetch` and `jest.mocked(revalidateTag)` both work with no cast.
- `arrange`/`expect`/`expectDenied` may be async — the helper awaits every one of them.
- In `arrange`, use `mockResolvedValue`, not `...Once` — `jest.clearAllMocks()` doesn't drain queued `...Once` values between the generated `it`s.
- When an action nests a second gate call (e.g. `claimVoyageDropletNode` → `claimNodeForUser`), the helper asserts required roles with `toHaveBeenNthCalledWith(1, ...)`, not `toHaveBeenCalledWith`.

## The guard test and allowlist

`testing/security/server-action-auth-guard.test.ts` scans every `"use server"` file under `lib/` and `app/`. It fails when:

- (a) an export is unguarded and not allowlisted;
- (b) a key is in both `PUBLIC_ACTIONS` and `PENDING_AUTH`;
- (c) a `PUBLIC_ACTIONS` reason is empty;
- (d) an entry is stale — the function no longer exists, or it's guarded but still in `PENDING_AUTH`.

Only exported function declarations are supported. `export const`, `export { … }`, `export default <expr>`, and re-exports fail as unsupported forms; type/interface exports are ignored.

**Using it:**

- Converting a function to `requireRole`/`withAuth`: delete its `PENDING_AUTH` entry, or CI fails it as stale.
- Adding a genuinely public action: add a `PUBLIC_ACTIONS` entry with a reason a reviewer can check.
- New code must never add a `PENDING_AUTH` entry — that list only shrinks.

**Known limits:**

- It only checks that a guard call exists — not that the result is honored, that the roles are right, or that ownership is actually checked.
- Calling a guarded helper doesn't count as guarded; the call must be in the export's own body (a nested closure counts, even if never called).
- Inline `"use server"` closures inside Server Components aren't scanned (e.g. `app/(editing)/draft/d/[slug]/page.tsx`) — ODY-504 audits those by hand.
- Route Handlers aren't covered, so audit them by hand. `app/api/user-activity/[userId]/route.ts` (ODY-509) calls `requireRole([SysAdmin])` (roles from Strapi, not the session token); its test is `testing/app/api/user-activity.test.ts`. `app/api/mentor/route.ts` (ODY-886) calls `requireRole([])` by hand, and its test covers the 401.

## Client components never call query-accepting read actions (ODY-640)

A Server Action's ID is only shipped to the browser when a `"use client"` module imports it. A read action that takes `StrapiRequestParams` (or `populate`/`fields`/`filters`/`sort`) and is client-imported lets any caller pick the query, e.g. `getEnrollByID` defaults to `populate: "*"` and `getAuthorizedUserByEmail` could populate enrollments, notes and groups.

**Rule:** client components never call read actions that accept Strapi query options. Pass the data down from a Server Component, or add a narrow action with a fixed query (and a guard). Never let a client trigger a derived write either: `changeEnrollmentRating` recomputes the droplet average on the server instead of the client calling `calculateDropletAverageRating` + `updateDropletAverageRating`.

`testing/security/client-query-actions-guard.test.ts` enforces this. It finds exported functions in `"use server"` files whose parameters accept query options, finds `"use client"` modules under `app/`, `components/`, `providers/`, `hooks/`, `contexts/` and `stores/`, and fails when a client module imports one that isn't in `CLIENT_QUERY_ACTIONS` (`testing/security/client-query-actions-allowlist.ts`), or when an entry is stale (no longer takes query options, no longer exists, or no client imports it). Keys look like `"lib/requests/droplet.ts#getDropletBySlug": "ODY-511"`. The list may only shrink; ODY-511 drains it. Never add an entry for new code.

**Known limits:** it follows only direct named imports in client modules (not helper modules, barrels, namespace imports or dynamic `import()`). The ground truth is the production build: after `next build`, an action is exposed when its ID from `.next/server/server-reference-manifest.json` appears in `.next/static/chunks/**/*.js`.

## Known gaps

- `withAuth` doesn't catch handler errors — a Strapi failure inside the handler rejects the whole action (e.g. `togglePresentationEnabled`, `claimNodeForUser`).
- Ownership data can be stale: `getDropletById` (used by `togglePresentationEnabled`/`setDropletHidden`) caches for up to 900s; the voyage/node lookups (`archiveVoyage`, `claimNodeForUser`, `unclaimVoyageDropletNode`) always refetch.
- Rate-limit tiers in other actions may still read session roles directly, not `requireRole` (ODY-504). `createBugReport` now uses the roles from its gate (ODY-510).
