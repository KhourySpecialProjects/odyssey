title: "Add note" opens the new note ready to type (ODY-1024)
risk: 🟡 test on dev
kind: feature
---
Pressing "Add note" in the selection toolbar now opens the Notes tab with the new note in edit mode and the cursor in it, and on a highlight that already has a note it opens that note instead of making a second one. PR base: `feature/ui-overhaul`.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10182 · backend jest ✓ 799 · frontend build ✓ · ckeditor ✓ · backend build ✓ · b048dce4
**Test on dev:** Select text, Add note: the Notes tab opens with the cursor in the new note; Add note again on that highlight: the same note opens, no second note.
**Note:** Added a stable provider action `noteIdForHighlight`; the closed-panel focus test also passes without the animation-frame delay in jsdom, so check the cursor by hand on a wide screen and a phone.
**Overlaps:** Squad B (N9, ODY-1023) and Squad A (N8b, ODY-1022): none of their files changed here besides `lesson-notes.tsx`/`notes-bar.tsx`; Squad C owns this. Shares `lesson-renderer.tsx` (B only in tests).
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
