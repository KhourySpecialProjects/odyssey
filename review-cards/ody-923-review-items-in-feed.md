title: Review feedback and published notices show in the Activity feed (ODY-923)
risk: 🟡 test on dev
kind: bug

---

Authors never saw "feedback sent" or "published" review notices on /activity because the type filter dropped them; they now show with any pill selection, and count in the unread badge.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9891 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 700b0824
**Test on dev:** Have a reviewer send feedback on your droplet, then open /activity with the default pills → the feedback notice is listed and counted as unread.
**Overlaps:** ODY-506 (auth guards in `frontend/lib/requests/feed.ts`); this change only touches the type-filter lines.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
