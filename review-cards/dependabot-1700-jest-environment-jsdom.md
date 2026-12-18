title: Bump jest-environment-jsdom to 30.5.2, to match Jest 30
risk: 🟢 skim
kind: cleanup

---

Supersedes #1700. jest-environment-jsdom 30 matches the Jest 30 we already run and moves the tests from jsdom 20 to jsdom 26, which broke two test files. The review button now reloads through a two-line `reloadPage()` helper the test can mock, because jsdom 26 makes `window.location.reload` read-only. The note card test now expects the highlight colour as `rgb(254, 240, 138)`, the same colour as `#fef08a`, written the way jsdom 26 reports it.

**Note:** both tests check exactly what they did before, but their expressions changed: `expect(reloadPage)` instead of `expect(window.location.reload)` (4 lines), and the rgb() colour (1 line). With the reload call removed, the two "reloads" tests fail, so the checks still work.
**Test on dev:** CI covers it, no behaviour change.
**Overlaps:** frontend `package.json` and `package-lock.json` with the other open Dependabot PRs; regenerate the lockfile if one merges first and this conflicts.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
