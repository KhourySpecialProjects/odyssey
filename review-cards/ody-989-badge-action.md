title: Creators get 3 Claude badge options for a droplet, behind ENABLE_BADGE_AI (ODY-989)
risk: 🔴 careful
kind: feature
---
Adds `generateBadgeOptions`, the one action that returns 3 Claude emblem options (each with an editable ribbon title) for a droplet, stores them until new ones are asked for, and fails softly so submitting is never blocked; nothing in the app calls it until ODY-992's picker lands, and it stays off until `ENABLE_BADGE_AI=true`.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9943 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 4e5acb88

**Careful:** The new public `"use server"` export `generateBadgeOptions` lets in only authors or a System Admin (`assertOwner`), spends model money behind the `badge` rate-limit tier (5 an hour for creators, editors and students, 10 Faculty, 30 System Admin) and `ENABLE_BADGE_AI`, and handles a 409 by probing each option, redrawing the colliding ones once and saving the rest. For a live-copy edit, ODY-992 passes the live droplet's id: the ownership and review-freeze checks read the droplet whose id was passed, so they apply to the live droplet.
**Test on dev:** Run `scripts/badges/preview.ts --sample 10` (see the generator card) and check every droplet shows 3 clearly different emblems, no letters, no logos, readable small, and note the token total. Then set `ENABLE_BADGE_AI=true` locally (`frontend/.env.example` has the line, `false` by default) and call the action from `npm run dev` as an author: the first call takes under 50 seconds and saves 3 rows, a second call returns the same ids instantly, and `regenerate: true` replaces them. Only then turn the flag on in dev.
**Depends on:** `claude/ody-989-emblem-generator`
**Overlaps:** ODY-992 PR 2 (the picker, `feature/ui-overhaul`) calls it once this is on develop and synced.
**Suggested reviewer:** Jaylen (`JaylenZeng`, Mentor/AI owner)

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
