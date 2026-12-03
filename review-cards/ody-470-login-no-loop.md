title: Login no longer nests the URL after a failed sign-in, and says what happened (ODY-470)
risk: 🔴 careful
kind: bug

---

Opening /auth/login with no callbackUrl (or one that is rejected) used to send the login URL itself as the callback, so every failed try nested it deeper; now sign-in always gets a safe path (default `/explore`), and the page shows "Sign-in didn't finish. Try again." for `?error=` (a separate line for AccessDenied), never the raw code.

**Careful:** This is the login redirect path, so check that `callbackUrl` still goes through `safeCallbackPath` (open-redirect guard) and falls back only to the fixed `/explore`. Providers, secrets and session callbacks are untouched.
**Test on dev:** Open /auth/login?error=OAuthCallback, click "Log in with My Northeastern" and cancel at the provider → the page shows the message and the URL stays one level deep.
**Out of scope:** the apex→www redirect (infra), and why the reporter's Azure callback failed (needs production logs).
**Overlaps:** none known (no other branches checked)
**Suggested reviewer:** AwadBuisir10

**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9900 · backend jest ✗ (log: /tmp/tmp.f6ESovDfGe/backend-jest.log) · frontend build ✓ · ckeditor ✓ · backend build ✗ (log: /tmp/tmp.f6ESovDfGe/backend-build.log) · 5a8b4ce3
**Note:** the backend ✗ is the cloud sandbox (Node 22, backend `npm ci` fails: needs npm 11 / Node 24), not this change; no backend file is touched.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
