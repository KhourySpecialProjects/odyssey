title: Bug-fix bundle 3: draft editor and admin (ODY-471, ODY-872, ODY-546)
risk: 🟡 test on dev
kind: bug
---
Three fixes remain in this bundle: Preview right after typing shows the new text (ODY-471), the review panel is no longer announced as a dialog on screens 1280px and wider (ODY-872), and Admin > Reports row buttons match Admin > Droplets (ODY-546).

- ODY-471: Preview waits for the pending autosave (and a pending lesson title), refreshes the lesson cache, then opens.
- ODY-872: the review panel dock only gets `role="dialog"` below 1280px, after the screen size is read.
- ODY-546: report row buttons use the same size and gap as the droplets table.
- ODY-917 (Add User has a single X) is left out: develop already fixes it.

**Test on dev:**
- [ ] ODY-471: edit a lesson and click Preview right away → Preview shows the new text.
- [ ] ODY-872: open the review panel at 1280px or wider → a screen reader does not call it a dialog; below 1280px it still is one.
- [ ] ODY-546: open Admin > Reports next to Admin > Droplets → row buttons have the same size and spacing.

**Overlaps:** none
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
