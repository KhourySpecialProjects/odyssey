title: Droplet, lesson and AI import actions check who is calling (ODY-504)
risk: 🔴 careful
kind: bug

---

Droplet, lesson, dataset and AI import server actions used to run for any caller; now each one checks the signed-in user, and drafts can be read only by their authors, System Admins and Content Editors.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9979 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · fb5e32e3

**Careful:** Look at the caller checks in `lib/requests/droplet.ts` (`duplicateDroplet`, `createDroplet`, `favoriteDroplet`), the ownership lookups in `lib/requests/lesson.ts`, and the new read rule in `lib/auth/droplet-read.ts`.
**Note:** `getDroplets`, `getDropletBySlug` and `getDropletById` stay in `PENDING_AUTH`. No client component imports them any more (new narrow actions replace them), but Server Components still pass them flexible options. Moving them to a server-only module touches about 34 files, so it is left for a follow-up.
**Note:** `updateDropletAverageRating` moved to `lib/requests/droplet-rating.ts` (server-only, not an action). `getGalleryBySlug` and `getRandomFunFactDroplet` are now fixed queries listed in `PUBLIC_ACTIONS` with reasons.
**Note:** `getLessonBySlug` and `getDatasetsByDropletId` add one uncached lookup per read to check the droplet is readable.
**Test on dev:** Signed in as a user who is not an author, open a draft droplet's lesson link and call "Copy to edit draft" on it → nothing is returned or copied. As an author, the same steps work.
**Overlaps:** none known (the other ODY-501 squads edit other sections of `server-action-auth-allowlist.ts`).
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
