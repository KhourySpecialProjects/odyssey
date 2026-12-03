title: Enrollment and progress actions act only on your own enrollments (ODY-507)
risk: 🔴 careful
kind: bug

---

Enrollment, lesson-progress, voyage-progress and playlist actions could be called from any browser with any enrollment or user id. They now always act on the signed-in user, and changing another user's progress is refused.

**Careful:** Look at the ownership check on every enrollment write (`assertOwner` with no admin bypass in `enrollment.ts`), and at the reads, group enrollment helpers and `enrollInVoyageDirect` that moved to `import "server-only"` files, which do no auth themselves.
**Test on dev:** Sign in, open a droplet, view a lesson and rate it → progress saves. Then call the lesson or rating action with another user's enrollment id → it is refused and nothing changes.
**Reviews:** 2 of 3 · last verdict ship
**Checks:** prettier ✓ · eslint ✓ · frontend jest ✓ 9932 · backend jest ✗ · frontend build ✓ · ckeditor ✓ · backend build ✗ · 06ce0fb5 (the backend failures are environmental: `npm ci` in backend/ fails on this machine because the lockfile is missing `date-fns` and Node is 22, not 24; this branch changes nothing in backend/)
**Note:** The friends dialog now shows an empty "Completed Droplets" list for a friend whose profile is private, matching the profile page. `claimNodeForUser` now needs the same roles as `claimVoyageDropletNode`, also when claiming for yourself. `enrollInVoyageDirect` now refuses draft voyages. Group enrollment (`groups.ts`) now imports its helpers from the new `*-server.ts` files; ODY-503 touches the same file.
**Overlaps:** `lib/requests/groups.ts` (ODY-503, import lines only), `changeEnrollmentRating` in `lib/requests/enrollment.ts` (ODY-629, only its auth lines changed here), `testing/security/server-action-auth-allowlist.ts` (other squads, different sections).
**Suggested reviewer:** bradycai

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
