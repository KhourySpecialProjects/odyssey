title: Notes saved from Mentor show a "From Mentor" label (ODY-1022)
risk: 🟡 test on dev
kind: feature
---
A note saved with "Save to notes" in Mentor now shows a small "From Mentor" label with the Sparkles icon in the notes sidebar, and the label stays after the student edits the note.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10179 · backend jest ✓ 799 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 9ca99405
**Test on dev:** save a Mentor answer to notes → the note shows "From Mentor"; edit the note → the label stays. Older Mentor notes are not marked.
**Overlaps:** other notes squads: `note-card.tsx` (N9, ODY-1023, quote/jump parts). Base branch: `feature/ui-overhaul`.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
