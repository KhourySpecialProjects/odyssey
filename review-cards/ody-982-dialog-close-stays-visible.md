title: Dialog close buttons stay visible while the content scrolls (ODY-982)
risk: 🟡 test on dev
kind: bug

---

In a dialog or sheet taller than the screen, the X used to scroll away with the content; now the content scrolls inside the dialog and the X stays in the corner.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** prettier ✓ · eslint ✓ · frontend jest ✓ 9894 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 5c332226
**Test on dev:** open Import Lesson from Markdown (or an Activity dialog on /admin/users) in a short window and scroll → the X stays at the top right.
**Note:** `DialogContent` and `SheetContent` now wrap their children in a scroll area. A dialog that passes `overflow-hidden` keeps the old layout (analytics, command, create-user, import-file). On a bottom-sheet dialog the drag handle sits 4px lower. This wrapper was chosen over a sticky close because a sticky close must come first in the DOM, which would give it focus on open, and it cannot span a grid.
**Overlaps:** none known (does not touch import-file-modal.tsx or create-user.tsx)
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
