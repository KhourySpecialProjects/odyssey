title: Remove Mark addressed from review comments; creators reply instead (ODY-897)
risk: 🔴 careful
kind: major
---
## Walkthrough

Creators no longer see a "Mark addressed" button on a reviewer's comment. They answer by replying, and only the reviewer resolves the comment. The "addressed" notes and counts are gone from the lesson and overview review panels, for creators and for reviewers.

## Changes

| Layer / Files | Summary |
| --- | --- |
| **Server action removed**<br>`frontend/lib/requests/reviews.ts`, `frontend/types/index.d.ts` | Deletes the `markAddressed` server action (it is in a `"use server"` file) and its helper type. The `addressedAt` field is no longer requested when sent feedback is fetched, and is gone from the `ReviewComment` type. |
| **Backend carry-over**<br>`backend/src/lib/review-workflow.ts`, `backend/tests/api/review-workflow.test.js` | When a new round starts, copies of unresolved comments no longer copy `addressedAt`. The `addressedAt` field stays in the Strapi schema, unused. No schema change. |
| **Comment cards and tags**<br>`comment-card.tsx`, `comment-tag.tsx`, `comment-layer.tsx`, `feedback-layer.tsx`, `outdated-comments.tsx`, `section-comments.tsx` (all in `frontend/components/draft/review/`) | Removes the Mark addressed button, the "Marked addressed" note and the addressed styling. The creator keeps Reply. |
| **Counts and strips**<br>`comment-strip.tsx`, `feedback-strip.tsx`, `overview-feedback.tsx`, `lib/review-comments.ts`, `hooks/use-sent-feedback.ts`, `lesson-renderer.tsx` | Removes the addressed counts and the code that tracked them, so the strips and the overview panel count carried and open comments only. |
| **Tests and docs**<br>`frontend/tests/components/draft/*`, `frontend/testing/*`, `docs/agent/*.md` | Deletes `reviews-addressed.test.ts`, updates the other tests to expect no Mark addressed, and updates the docs and the server action auth notes. |

## How it flows

```mermaid
sequenceDiagram
  participant C as Creator
  participant CC as CommentCard
  participant H as useSentFeedback
  participant R as Reviewer
  participant API as Strapi
  C->>CC: opens a reviewer comment
  CC-->>C: shows Reply, no Mark addressed
  C->>CC: writes a reply
  CC->>API: saves the reply on the comment
  R->>CC: reads the reply
  R->>API: resolveComment
  H-->>C: comment shows as resolved
```

**Estimated review effort:** 3 (Moderate) · ~25 minutes
**Merge risk:** Medium. It deletes a server action and changes the review workflow for creators and reviewers, so a stale client calling `markAddressed` would fail.
**Depends on:** nothing
**Overlaps:** `claude/ody-281-delete-spinners-develop` also changes `frontend/components/draft/lesson/lesson-renderer.tsx` (different lines, no conflict seen).
**Suggested reviewers:** `AwadBuisir10`, `JaylenZeng`
**Note:** `markAddressed` is removed from `frontend/lib/requests/reviews.ts`, a `"use server"` file. No remaining export there changed.
**Note:** The `addressedAt` field stays in the Strapi schema. Comments already marked addressed keep the value, but nothing shows or copies it.
**Note:** Rebuilt on today's develop. The "Marked addressed" note in `comment-card.tsx` and the carried-comments doc line were adjusted to develop's version.

## How to test on dev

1. As a creator, open a droplet that has sent feedback with comments → each comment shows Reply and no "Mark addressed".
2. Reply to a comment → the reply appears and the comment stays open.
3. Open the lesson review panel and the overview panel → no "addressed" notes or counts.
4. As the reviewer, resolve the comment → it shows as resolved for the creator.
5. Submit for a new round with an unresolved comment → it carries over with "carried from round 1" and no addressed note.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
