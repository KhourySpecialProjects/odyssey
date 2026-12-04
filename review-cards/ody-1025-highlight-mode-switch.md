title: Highlight mode switch and colour in the Notes tab (ODY-1025)
risk: 🟡 test on dev
kind: feature
---
Learners can turn on Highlight mode and pick its colour in the Notes tab's toolbar row, and the Notes button shows a dot in that colour while it's on (the switch only sets the mode: saving highlights comes in the next PR).

**Base:** `feature/ui-overhaul`
**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10190 · backend jest ✓ 799 · frontend build ✓ · ckeditor ✓ · backend build ✓ · b09b28dd
**Test on dev:** Open a lesson, Notes tab, turn on Highlight mode and pick Green, then close the panel → the Notes button shows a green dot, and selected text previews green.
**Overlaps:** other squads' work on `droplet-lesson-wrapper.tsx` (Notes toolbar slot) and `highlight-layer.tsx` (root element only); `lesson-renderer.tsx` gets one prop.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason. (No `"use server"` file changed.)
