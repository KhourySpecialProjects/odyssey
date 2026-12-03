title: Slack notifications send wherever a webhook is set (ODY-902)
risk: 🔴 careful
kind: bug

---

Slack messages for access requests and creation requests never arrived from dev or prod because the backend only sent them when `NODE_ENV` was `production`; now having `SLACK_WEBHOOK_URL` set is the only condition.

**Careful:** This changes when a webhook is used, so check which channels the real webhooks post to and that no one has a real webhook in a local `.env`.
**Test on dev:** Submit an access request with a webhook set on dev → one message appears in that webhook's channel; with no webhook set, nothing is sent.
**Overlaps:** none known (does not touch the droplet lifecycle, which ODY-809 owns).
**Suggested reviewer:** AwadBuisir10
**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9887 · backend jest ✓ 791 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 58da52da

**Decide before merging:**

- Which channel each webhook posts to (Slack app settings → Incoming Webhooks).
- Whether dev should post at all: point dev at a test channel or remove its webhook.
- Whether prod has a webhook. If it does, admins start getting access- and creation-request messages.
- Each developer checks that their local `backend/.env` has no real webhook.

**Note:** `backend/.env.example` still says "PROD ONLY" for the webhook; it was left alone because the brief forbids editing env files.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [x] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
