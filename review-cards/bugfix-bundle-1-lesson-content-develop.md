title: Bug-fix bundle 1: lesson content (ODY-261, ODY-469)
risk: 🟡 test on dev
kind: bug
---
Two lesson fixes: a dollar sign in lesson text (like "$5 and $10") stays plain text in the editor and the reader while real math still renders (ODY-261), and quiz answer text no longer gets selected when clicked and is no longer read as the control's name by a screen reader (ODY-469).

- ODY-261: text with dollar signs stays plain; only `$$...$$` blocks, `$x^2$`-style inline math or the slash menu make LaTeX.
- ODY-469: answer input is named through `aria-labelledby`; clicking the answer text still picks it.

**Test on dev:**
- [ ] ODY-261: type "it costs $5 and $10" in a lesson, save, then view it → the text stays as typed; `$x^2 + y$` still shows as math.
- [ ] ODY-469: in a quiz, click an answer's text → it selects the answer without highlighting the text, and a screen reader announces the answer text as the control's name.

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
