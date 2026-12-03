title: Tighten TypeScript lint rules in lib/ and types/ (ODY-615)
risk: 🔴 careful
kind: cleanup
---
Makes the `any`, unused-variable, `prefer-const`, wrapper-type and unused-expression lint rules errors, and fixes the code they flag in `lib/` and `types/` with type changes and renames only; 418 changed lines across 20 files, no behaviour change.

**Careful:** it edits many `"use server"` files (`lib/actions.ts`, `lib/requests/*.ts`); the edits are types, renames of unused variables and removal of unused ones, so check no function body changed. The few `any` left in `lib/utils.ts` carry an `eslint-disable` comment saying why.
**Test on dev:** CI covers it, no behaviour change.
**Overlaps:** it also changes `frontend/eslint.config.mjs` (see below), and edits `lib/requests/authorized-user.ts`, `feed.ts` and `lesson.ts` like `claude/ody-718-dead-request-functions-develop`. Open PRs #1558 to #1563 edit `lib/requests/groups.ts`, `droplet.ts`, `enrollment.ts`, `feed.ts`, `lesson.ts` or `authorized-user.ts`, and #1564 edits `lib/actions.ts` and `lib/auth/options.ts`. The other branches in this lint batch (ody-718, ody-615, ody-614, ody-616) also change the ESLint config, so whichever merges second needs a small conflict fix in `frontend/eslint.config.mjs`.
**Suggested reviewer:** `JaylenZeng`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
