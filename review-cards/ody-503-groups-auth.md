title: Group actions check who is calling (ODY-503)
risk: 🔴 careful
kind: bug

---

Anyone could change, delete or read any group by calling its actions directly; now every group action checks the signed-in user against the group in Strapi (managers and admins write, members read, Faculty create).

**Careful:** Check `authorizeGroup` in `frontend/lib/requests/groups.ts`: the caller always comes from the session, and `enrollUsers`, due dates and `getGroupDueDates` now take a `groupId` and load the group on the server.
**Test on dev:** As a member who is not a manager, open a group's page and try Edit Group → the group page loads, but changes are refused; as the creator, edit the group and set a due date → both save.
**Overlaps:** none found.
**Suggested reviewer:** AwadBuisir10

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9843 · backend jest ✗ (log: /tmp/tmp.f1SKhLaQSd/backend-jest.log) · frontend build ✓ · ckeditor ✓ · backend build ✗ (log: /tmp/tmp.f1SKhLaQSd/backend-build.log) · 96ed2e5a

**Note:** The two backend checks fail only because `jest` and `strapi` could not be installed here (Node 22 and npm 10; the backend lock file needs npm 11). This branch changes nothing under `backend/`.
**Note:** `getUserDueDates` still accepts `sort` and `fields`, scoped to the caller's own rows, to keep its signature for ODY-1011.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
