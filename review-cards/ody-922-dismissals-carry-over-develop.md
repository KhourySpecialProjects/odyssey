title: Publishing an edit keeps the draft's scan dismissals (ODY-922)
risk: 🔴 careful
kind: bug
---
Flags dismissed on an [EDIT] draft used to come back after publishing; the dismissals now move onto the original droplet, and a draft row that duplicates one the original already has is deleted.

**Careful:** `moveDismissalsToLive` deletes duplicate rows and re-points the rest. A flag matches on `checkId`, `ruleId`, `partId` and `blockId` (null when absent), not on `message`. It asserts it is in the transaction and runs inside `publishEdit`'s `strapi.db.transaction()`, and a test confirms a failed publish leaves the draft's rows untouched.
**Note:** Stacked on `claude/ody-875-edit-scans-carry-over-develop`: open it after that PR, with `--base claude/ody-875-edit-scans-carry-over-develop`. Like ODY-875, it covers `publishEdit` only, not the publish-from-review path.
**Test on dev:** Dismiss a flag on an [EDIT] draft's checks page, publish the edit, then open the original droplet's checks page → the flag is still dismissed.
**Overlaps:** `claude/ody-875-edit-scans-carry-over-develop` (the base) changes `backend/src/lib/publish-edit.ts` and `backend/tests/api/publish-edit.test.js`. Outside this batch, `claude/ody-826-publish-keeps-progress` changes both files too.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
