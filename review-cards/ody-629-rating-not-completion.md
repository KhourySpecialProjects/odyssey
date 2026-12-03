title: Rating a droplet no longer marks it complete (ODY-629)
risk: 🟡 test on dev
kind: bug

---

Rating a droplet on the recap page used to mark it complete even when lessons were unviewed; now rating saves only the rating, and completion stays with the lesson-save path.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** prettier ✓ · eslint ✓ · frontend jest ✓ 9885 · backend jest ✗ · frontend build ✓ · ckeditor ✓ · backend build ✗ · 09a16bc3
**Note:** Backend jest and build fail only in this cloud session: `npm ci` in `backend/` cannot install (lock file out of sync with this npm 10 and Node 22). Backend code is untouched.
**Note:** Voyage-step recording was removed from rating. Lesson-save (`updateViewedLessons`) and `recordMissingCompletion` still record voyage steps when a droplet becomes complete.
**Note:** Past rating-only completions (about 1 in the data) are not undone.
**Test on dev:** Open a droplet's recap page from the sidebar before finishing its lessons and rate it → the rating saves but the droplet is not marked complete.
**Overlaps:** ODY-507 may change the auth lines of `changeEnrollmentRating` in `frontend/lib/requests/enrollment.ts`; this change leaves those lines alone.
**Suggested reviewer:** bradycai

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
