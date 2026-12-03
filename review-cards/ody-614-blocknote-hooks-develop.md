title: Fix hook usage in BlockNote blocks and make the lint rule an error (ODY-614)
risk: 🟢 skim
kind: cleanup
---
The image, latex, slide-break and column-break editor blocks now call their hooks from named components instead of inside the `render` callback, and `react-hooks/rules-of-hooks` is an error; 1,550 changed lines in 5 files, mostly re-indentation (about 170 ignoring whitespace), no behaviour change.

**Test on dev:** in a draft lesson, insert an image, a latex block and a slide break → each renders and edits as before, and the slide break still shows its two-column toggle and overflow warning.
**Overlaps:** the four block files under `components/ui/blocknote/blocks/` are not changed by any other open branch or PR. The other branches in this lint batch (ody-718, ody-615, ody-614, ody-616) also change the ESLint config, so whichever merges second needs a small conflict fix in `frontend/eslint.config.mjs`.
**Suggested reviewer:** `JaylenZeng`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [ ] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
