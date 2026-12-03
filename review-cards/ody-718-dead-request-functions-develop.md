title: Remove unused request functions (ODY-718)
risk: 🔴 careful
kind: cleanup
---
Removes `fetchAnnouncementById`, `fetchContentEditors` and `completeLesson` (nothing on develop calls them), with their tests, query-catalog entries and auth-allowlist entries; 368 changed lines across 10 files, no behaviour change.

**Careful:** it deletes exported `"use server"` functions and their `PENDING_AUTH` allowlist entries in `testing/security/server-action-auth-allowlist.ts`; check that no caller remains (a repo-wide search finds none outside tests and docs).
**Test on dev:** CI covers it, no behaviour change.
**Overlaps:** open PRs #1558, #1560, #1562, #1564 edit `testing/security/server-action-auth-allowlist.ts` and/or `testing/contract/strapi-query-catalog.ts`; #1559, #1561, #1563 edit `lib/requests/lesson.ts`, `feed.ts` or `authorized-user.ts` and their tests. Those are small conflicts around removed lines. `claude/ody-615-lib-types-lint-develop` also touches `authorized-user.ts`, `feed.ts` and `lesson.ts`. The other branches in this list also change the ESLint config, but this one does not touch it, so there is no conflict there.
**Suggested reviewer:** `AwadBuisir10`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
