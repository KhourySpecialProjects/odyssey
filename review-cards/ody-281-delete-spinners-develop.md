title: Delete buttons show a spinner while deleting (ODY-281)
risk: 🔴 careful
kind: bug
---
Deleting a block, lesson or droplet gave no sign that anything was happening, so people could click again. The button now shows a spinner and is disabled until the delete finishes.

**Careful:** This changes the buttons that delete blocks, lessons and droplets, so check that each delete still runs once and still asks for confirmation.
**Test on dev:** Delete a block, a lesson and a droplet from a draft → each asks for confirmation, then shows a spinner on a disabled button, and the item is deleted once.
**Overlaps:** `claude/ody-897-remove-mark-addressed-develop` also changes `frontend/components/draft/lesson/lesson-renderer.tsx`.
**Suggested reviewer:** `AwadBuisir10`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
