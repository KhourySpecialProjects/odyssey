title: Repeated-paragraph flags quote the paragraph (ODY-876)
risk: 🟡 test on dev
kind: feature
---
The Overview scan's "no repeats" flags now quote the first words of the repeated paragraph and name the other lesson, instead of only saying "This paragraph also appears in ...".

**Test on dev:** Copy one paragraph into two lessons of a droplet and run the Overview scan → the flag on the second lesson reads `"First eight words of it…" also appears in Lesson 1 · Title.`
**Overlaps:** `claude/ody-924-spelling-without-ai-develop` also changes `frontend/lib/overview-scan/config.ts` (same `RULES_VERSION` line, same value, merges cleanly).
**Suggested reviewer:** `AwadBuisir10`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
