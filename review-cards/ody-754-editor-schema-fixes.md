title: Lessons with inline math, classic blocks or imported strikethrough open in the editor (ODY-754)
risk: 🟡 test on dev
kind: bug

---

Lessons with inline math, imported strikethrough or underline, or classic blocks no longer break the editor: old inline math is read under a new name, the importer keeps the text but drops those two styles, and classic lessons stop logging duplicate key warnings.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9897 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 9d259001
**Test on dev:** import a Markdown lesson containing `~~old~~` and `<u>under</u>`, then open it in the editor → it opens, text kept, no strike or underline.
**Overlaps:** `origin/claude/bugfix-bundle-1-lesson-content` edits `blocknote-editor-client.tsx` (the `$` handling, ODY-261); this branch changes only the initial-content line there.
**Suggested reviewer:** AwadBuisir10

**Note:** parts 4 (camel-case slugs) and 5 (dead `edit` status) of ODY-754 are not done and stay open.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
