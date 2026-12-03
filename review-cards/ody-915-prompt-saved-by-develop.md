title: Scorecard prompts record and show who saved them (ODY-915)
risk: 🔴 careful
kind: feature
---
Saving the Score with AI prompts now records who saved them and when, and the admin Scorecard prompts page shows "Last saved by ... on ...".

**Careful:** Adds `promptUpdatedBy` (relation to authorized-user) and `promptUpdatedAt` to the `ai-scoring-setting` schema. `saveAiScoringPrompt` sends `user.id` from the `withAuth` session, after the form data, so a caller cannot set it. The backend route takes `userId` from the request body, so this branch also limits `POST /api/ai-scoring-setting/prompt` to the Next.js server's API token (`global::service-token-only`); only that verified call can supply the id.
**Test on dev:** As a System Admin, save the prompts on the admin Scorecard prompts page → the page then shows "Last saved by <your name> on <date>".
**Overlaps:** `docs/agent/backend-architecture.md` is also changed by several older branches (e.g. `claude/ody-1019-mentor-tab`, `claude/ody-878-scan-fingerprint`); the edits are on different lines.
**Suggested reviewer:** `JaylenZeng`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
