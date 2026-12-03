title: Publishing an edit keeps students' progress without duplicate enrollments (ODY-826)
risk: 🔴 careful
kind: bug

---

When an [EDIT] draft is published, students' viewed lessons now carry over to the live lessons, and a user enrolled in both the draft and the live droplet ends up with one enrollment instead of two.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9887 · backend jest ✓ 796 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 190dc03d

**Careful:** The merge deletes the draft enrollment, so check `backend/src/lib/enrollment-carry.ts` for the delete and the union of viewed lessons. Notes linked to a merged draft enrollment are not re-pointed (reviewer nit).
**Test on dev:** Enroll as the same user in a live droplet and its [EDIT] draft, view a lesson in each, then publish the edit → the user has one enrollment on the droplet with both lessons counted.
**Overlaps:** `claude/ody-922-dismissals-carry-over` and `claude/ody-875-edit-scans-carry-over` also edit `backend/src/lib/publish-edit.ts` (this branch changes only the enrollment move step there).
**Suggested reviewer:** bradycai

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
