title: "Edited since last scan" only shows when scanned content changed (ODY-878)
risk: 🔴 careful
kind: bug
---
The pre-publish checks page said "Edited since the checks last ran" after unrelated writes such as lock updates; it now compares a hash of the scanned content, so lock writes no longer trigger it and a deleted lesson does.

**Careful:** adds a `contentHash` field (string, max 64) to the Overview scan schema, saved by `runOverviewScan`. Scans saved before it have none, so the page skips the hash comparison for them: they show the notice only when a lesson that had a flag was deleted, and an edit to unflagged content is not flagged until the checks are run again. A scan with no hash is never reported as edited by the hash.
**Test on dev:** Run the checks, then let the editor's lock heartbeat update (or just wait) → no "Edited since" notice; change a lesson's text, reload → the notice shows.
**Overlaps:** none
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
