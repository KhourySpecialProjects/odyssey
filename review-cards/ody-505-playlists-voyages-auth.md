title: Playlist and voyage actions check who is calling (ODY-505)
risk: 🔴 careful
kind: bug

---

Anyone could edit, delete or create playlists as someone else, rewrite any voyage as Faculty, and read private playlists and draft voyages through the server actions. Now playlist writes need the author or an admin, voyage updates need the owning Faculty member or an admin, and private playlists and drafts are only returned to their owners.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9900 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · a5989474

**Careful:** Check the author and admin rules in `lib/requests/playlist.ts` and `updateVoyageWithNodes`. Also check that the Strapi-query reads moved to the server-only `lib/requests/playlist-reads.ts`, and that `getVoyageBySlug` now decides draft access itself.
**Note:** `createPlaylist` and `getArchivedVoyagesForAuthor` no longer take a user id. `getVoyages` moved to `PUBLIC_ACTIONS` (fixed published-only query). The review ran on a5989474; later commits only add the review file.
**Test on dev:** As a Faculty member, open another Faculty member's draft voyage at `/v/<slug>` → 404; open your own draft → it loads.
**Overlaps:** none found in the changed files (other squads edit only their own lines of `server-action-auth-allowlist.ts`).
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
