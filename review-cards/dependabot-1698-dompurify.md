title: Bump dompurify to 3.5.1, with the null check its new types ask for
risk: 🟢 skim
kind: cleanup

---

Supersedes #1698. DOMPurify 3.5.1 fixes a few edge cases and now types `sanitize(..., { RETURN_DOM_FRAGMENT: true })` as possibly null, which broke the build in `lib/badges/emblem.ts`. The badge emblem sanitizer now returns null for that case, as it already does for any SVG it can't use.

**Test on dev:** CI covers it, no behaviour change.
**Overlaps:** frontend `package.json` and `package-lock.json` with the other open Dependabot PRs; regenerate the lockfile if one merges first and this conflicts.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [ ] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
