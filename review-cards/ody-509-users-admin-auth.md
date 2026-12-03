title: The user directory and admin analytics need the right role (ODY-509)
risk: 🔴 careful
kind: bug

---

Any signed-in browser could call the user directory, the admin stats and the droplet analytics actions; now the directory reads are server-only, admin stats need System Admin, droplet analytics need System Admin or an author, and the PostHog query only takes integer ids.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9925 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · cabfaf5a

**Careful:** the auth checks in `lib/requests/authorized-user.ts`, `admin-stats.ts`, `analytics.ts` and `droplet-analytics.ts`, and the new server-only module `lib/requests/authorized-user-server.ts` that about 15 files now import.
**Test on dev:** as a Faculty user open the group management page and add members by search and by bulk email → both work; as a non-admin the user-activity API and admin pages stay closed.
**Overlaps:** none checked (no access to other branches in this run); the callers of `getAuthorizedUserByEmail` in `droplet.ts`, `enrollment.ts`, `lesson.ts`, `groups.ts` and others had their import line changed.
**Suggested reviewer:** AwadBuisir10

**Note:** `resolveEmailsToUserIds` keeps System Admin, Faculty and Content Creator because the group page uses it; it now takes at most 200 valid emails.
**Note:** the group and author pickers now search on the server and look up chips with a new `fetchUserCards` action (names and photos only, no email). The public contributors pages no longer receive emails, and a nameless creator shows "Contributor".
**Note:** `getDropletAnalytics` no longer takes lessons from the client. `fetchAuthorizedUsersMetadata` and `fetchContentEditors` were removed (no remaining callers beyond admin stats, which now uses a fixed count).
**Note:** left as nits from review 2: a hook test for `use-user-cards`, the local type in `fetchWebsiteCreators`, and an id-based photo fallback in the author card.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
