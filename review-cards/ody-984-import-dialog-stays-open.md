title: Import from File can't be closed while lessons are being created (ODY-984)
risk: 🟡 test on dev
kind: bug

---

While Import from File was creating lessons, the X, Escape and an outside click still closed the dialog and the import carried on unseen (risking duplicates); now the dialog stays open during "Creating Lessons…", and if creating fails it returns to the preview step instead of getting stuck.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** prettier ✓ · eslint ✓ · frontend jest ✓ 9890 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · e98d9b50
**Test on dev:** In a droplet, Import from File, upload a PDF, click Create Lessons → the X is hidden, and Escape and an outside click do nothing until the lessons appear and the dialog closes.
**Overlaps:** none known; `frontend/components/ui/dialog.tsx` is deliberately untouched (ODY-982 changes it).
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
