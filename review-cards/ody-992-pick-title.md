title: Badge pick route takes an edited title, and a guarded pickDropletBadge action (ODY-992)
risk: 🔴 careful
kind: feature
---
Creators' badge pick can now carry an edited ribbon title (1–60 characters after trimming), and a new guarded `pickDropletBadge` server action saves the pick; there is no UI yet (the dialog is PR 2).

**Careful:** The new `"use server"` export (`withAuth`, `assertOwner` on the draft and, for an edit draft, on the live droplet, plus the review-freeze check), and the strict-REST body change on `POST /droplet-badges/pick` (`title` is now an allowed key; without it the route behaves as before).
**Test on dev:** With `npm run dev` and Postgres, save three options for a droplet with the service token, pick one with `title: "  Loop Master  "` → the row title is "Loop Master", the other options are gone, and a second pick returns 409.
**Overlaps:** none with open PRs; ODY-1012 PR 2 edits `content-action-button.tsx` and the sidebar later, not these files.
**Suggested reviewer:** AwadBuisir10
**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10022 · backend jest ✓ 777 · frontend build ✓ · ckeditor ✓ · backend build ✓ · d37d7d16

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
