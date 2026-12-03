title: Add User fits phones and dark mode, and Droplet Analytics opens on phones (ODY-983)
risk: 🟡 test on dev
kind: bug

---

The admin Add User dialog was cut off on a 375px phone and its headings stayed black in dark mode, and /admin/droplets had no analytics button on phones; now the dialog stacks and fits, headings follow the theme, and each phone card has an analytics button.

**Reviews:** 1 of 3 · last verdict ship
**Checks:** prettier ✓ · eslint ✓ · frontend jest ✓ 9891 · backend jest ✗ (log: /tmp/tmp.94Gbtmt6qB/backend-jest.log) · frontend build ✓ · ckeditor ✓ · backend build ✗ (log: /tmp/tmp.94Gbtmt6qB/backend-build.log) · 93f856a6

**Note:** The two backend ✗ are not from this change. No backend files changed, and the sandbox could not install backend packages (needs npm 11, had npm 10). The mobile card is no longer one big link: the analytics button sits beside it, and the small arrow was removed.
**Test on dev:** At 375px open /admin/users, click Create User → all content fits and the email field and Add User button stack. In dark mode the headings are readable. Open /admin/droplets → tap the chart button on a card to open Droplet Analytics.
**Overlaps:** none (ODY-917 close-button change from `claude/bugfix-bundle-3-editor-admin` is already on develop in `create-user.tsx`; this keeps it)
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
