title: Publishing an edit keeps the draft's Overview scans (ODY-875)
risk: 🔴 careful
kind: feature
---
When an [EDIT] draft is published, its Overview scans now move onto the original droplet, so the scan history carries over instead of being left with no droplet.

**Careful:** `moveOverviewScansToLive` re-points scan records inside the publish step: it calls `assertInTransaction`, runs between `moveReviewsToLive` and `deleteEditDraft` in `publishEdit`'s `strapi.db.transaction()`, and a test confirms a failed publish leaves the scans on the draft.
**Note:** only `publishEdit` is covered. The publish-from-review path in `backend/src/lib/review-workflow.ts` also calls `deleteEditDraft` and does not move scans.
**Test on dev:** Run the pre-publish checks on an [EDIT] draft, publish it, then open the original droplet's checks page → the draft's scan is its latest scan.
**Overlaps:** `claude/ody-922-dismissals-carry-over-develop` (stacked on this branch) changes `backend/src/lib/publish-edit.ts` and `backend/tests/api/publish-edit.test.js`. Outside this batch, `claude/ody-826-publish-keeps-progress` changes both files too.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
