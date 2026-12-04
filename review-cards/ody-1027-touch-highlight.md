title: Highlight mode on touch: one big Highlight button (ODY-1027)
risk: 🟡 test on dev
kind: feature
---
With Highlight mode on, a phone or tablet's selection toolbar now leads with one large "Highlight" button in the mode's colour, and one tap saves the highlight (then the Undo toolbar and announcement from ODY-1026), so nothing is saved while a selection handle is still being dragged.

**Base:** `claude/ody-1026-auto-highlight`
**Audit fix:** carries 947d's audit fix (Undo toolbar after a real auto-save, no colour toolbar mid-save); the quick Highlight tap uses the same counter guard.
**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10217 · backend jest ✓ 799 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 9b50273c
**Test on dev:** On a real iPhone (Safari) and an Android phone (Chrome), turn the mode on, long-press a word, adjust the handles, then tap "Highlight" → it saves in the mode's colour and the toolbar shows Undo; with the mode off the toolbar is unchanged. The tap re-reads the live selection, so check it survives the tap on iOS.
**Overlaps:** `highlight-layer.tsx` is shared with the note-links squad (different functions).
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason. (No `"use server"` file changed.)
