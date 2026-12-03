title: Make hooks, key and entity lint rules errors in components/ (ODY-616)
risk: 🟢 skim
kind: cleanup
---
`react-hooks/exhaustive-deps`, `react/jsx-key` and `react/no-unescaped-entities` are now errors, and each existing exception carries a comment saying why; 93 changed lines across 39 files, no behaviour change (the BlockNote block files stay at a warning for `exhaustive-deps`).

**Test on dev:** CI covers it, no behaviour change.
**Overlaps:** open PRs #1541, #1540 (`mentor-panel.tsx`), #1547 (`content-action-button.tsx`, `sidebar.tsx`) and #1557 (`blocknote-editor-client.tsx`) touch the same component files. The other branches in this lint batch (ody-718, ody-615, ody-614, ody-616) also change the ESLint config, so whichever merges second needs a small conflict fix in `frontend/eslint.config.mjs`.
**Suggested reviewer:** `JaylenZeng`

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [ ] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
