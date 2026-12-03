title: Admin droplets: filter by status, sort by date (ODY-247)
risk: 🟡 test on dev
kind: feature
---
On the admin droplets table, admins can now filter by status (draft, edit, published) and sort by created or updated date, newest or oldest first.

**Test on dev:** Open the admin droplets page, pick Status → Published in Filter, then choose Sort → Updated: newest → only published droplets show, newest update first.
**Overlaps:** `claude/ody-983-admin-phone-dark-mode` also changes `frontend/components/admin/droplets/droplets-page-client.tsx`.
**Suggested reviewer:** `AwadBuisir10`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
