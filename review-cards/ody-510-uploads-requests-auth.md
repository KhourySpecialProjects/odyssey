title: Uploads, deletes, requests and notebook saves check who is calling (ODY-510)
risk: 🔴 careful
kind: bug

---

Uploads, deletes, request lists and notebook saves in `lib/actions.ts` were open to anyone who could call them; now each checks the caller's session, role and (for datasets and droplet images) droplet access, while avatars, access requests and bug reports still work for the people who need them.

**Careful:** Check the rules in `docs/agent/server-action-auth.md` ("Uploads, deletes and requests"): `deleteImage` is System Admin only, notebook saves are authoring roles only (nothing ties a notebook to an owner yet), and sign-in photo sync now uses `lib/storage/image-store.ts` directly.
**Test on dev:** Sign in as a Content Creator, upload a dataset to your own droplet → it works; call it with another author's droplet id → refused.
**Overlaps:** none known (not checked against other `claude/` branches).
**Suggested reviewer:** AwadBuisir10

**Reviews:** 3 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9939 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 169bccae

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
