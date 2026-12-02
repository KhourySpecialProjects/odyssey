title: Claude badge emblem generator and a preview script, not wired into the app yet (ODY-989)
risk: 🔴 careful
kind: feature
---
Adds the code that asks Claude for 3 different badge emblems for a droplet, plus a script that shows them on an HTML page; nothing in the app uses it yet, so no user notices a change.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9913 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 18dd56de

**Careful:** Untrusted SVG goes through `sanitizeEmblem` plus the no-text rule before anything returns it; check the 50 s deadline and the usage counting.
**Test on dev:** With `ANTHROPIC_API_KEY` in `frontend/.env.local`, run `npx tsx --conditions=react-server --env-file=.env.local scripts/badges/preview.ts --sample 10` and look at the HTML: 3 clearly different emblems per droplet, no letters, no logos, readable small. Also run it with `--droplet <id>` on 2 local droplets, and check lessons come out in the right order.
**Overlaps:** none
**Suggested reviewer:** Jaylen (`JaylenZeng`, Mentor/AI owner)

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
