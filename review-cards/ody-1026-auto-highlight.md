title: Highlight mode saves a selection as soon as it's finished (ODY-1026)
risk: 🔴 careful
kind: major
---
## Walkthrough

With Highlight mode on, a learner's finished selection in a lesson is saved straight away in the mode's colour. A toolbar then opens on the new highlight with Note, Explain and "Undo highlight", and screen readers hear "Highlighted in Green". Exact matches, selections that would merge, same-colour selections inside a highlight, Alt/Option and screen-reader selections open today's toolbar and save nothing. Mode off is unchanged.

## Changes

| Layer / Files | Summary |
| --- | --- |
| **Auto-highlight in the layer**<br>`components/droplets/lessons/highlight-layer.tsx` | `readSelection` is split: `toolbarFor` reads the segments and target, and both paths use it. `autoHighlight` runs `draftFor` per segment, falls back to the toolbar on merge, same colour inside or a failed save, otherwise awaits `onHighlight` and opens the toolbar on the saved ids. |
| **When a selection counts as finished**<br>`highlight-layer.tsx`, `lib/selection/use-selection-end.ts`, `lib/selection/index.ts` | `useSelectionEnd` (pointer release, Shift release) drives it. While a pointer or Shift+arrow selection is in progress or settling, the change-driven toolbar waits. Pointer-downs on the toolbar don't count. `SELECT_KEYS` and `isEditable` are exported for reuse. |
| **Undo label**<br>`components/droplets/lessons/selection-toolbar.tsx` | New `undo` prop: Remove reads "Undo highlight" on the post-save toolbar. |
| **Announcement**<br>`highlight-layer.tsx` | A visually hidden `aria-live="polite"` region (not `role="status"`). |
| **Tests**<br>`tests/components/droplets/highlight-layer.test.tsx`, `selection-toolbar.test.tsx` | New layer tests (mouse, Shift, Alt, merge, same colour, moving, Undo, Note, Explain, failures); existing selection tests untouched. |

## How it flows

```mermaid
sequenceDiagram
  participant U as Learner
  participant H as useSelectionEnd
  participant L as HighlightLayer
  participant S as Server action via onHighlight
  participant T as SelectionToolbar
  U->>H: releases the mouse or Shift
  H->>L: onEnd with altKey
  L->>L: toolbarFor then draftFor per segment
  alt Alt held, merge, same colour inside, exact match
    L->>T: open today's toolbar, save nothing
  else clean selection
    L->>S: await onHighlight
    S-->>L: saved ids
    L->>L: aria-live says Highlighted in colour
    L->>T: open on the new highlight with Undo, no focus
  end
```

**Estimated review effort:** 4 (Complex) · ~40 minutes
**Merge risk:** Medium. It changes how every selection behaves for learners with the mode on (merges, selections across blocks, code editors, LaTeX); mode off is unchanged.
**Depends on:** `claude/ody-1025-highlight-mode-switch` (PR base: `claude/ody-1025-highlight-mode-switch`)
**Overlaps:** `highlight-layer.tsx` and `droplet-lesson-wrapper.tsx` are shared with the note-links squad; `lib/selection/use-selection-end.ts` is only exported from.
**Suggested reviewers:** AwadBuisir10
**Note:** Gets a separate audit before merge.
**Audit:** fix before merge (Undo toolbar never opened after an auto-save in a real lesson; colour toolbar could open mid-save) → fixed in `45923d6c4`; fallbacks, Undo, mode-off, a11y and render cost clean.
**Note:** `highlight-layer.test.tsx` is new in this stack (ODY-1025 added its first cases); `generic-block-renderer.test.tsx` is unchanged.
**Reviews:** 1 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10217 · backend jest ✓ 799 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 45923d6c
**Known follow-ups:** N1 (a selection ending outside the layer gets no toolbar in the mode), N3 (a partly failed multi-block save still announces success), N5 (a stale toolbar stays during a keyboard selection).

## How to test on dev

1. Turn the mode on, drag-select a word, release → the green highlight appears and the Undo toolbar opens on it (with Note, Explain, Undo highlight) without taking focus; Undo removes it. Then mode off: select text, pick a colour, Note, Explain, Remove, Move highlight here → all as before.
2. Turn the mode on in the Notes tab, pick Green. Drag-select slowly, pausing mid-drag → nothing saves until release, then a green highlight and the toolbar. Press a new selection while a save is slow: it is left alone.
3. Double-click a word, triple-click a paragraph → each highlights once. Shift+arrows → highlights on Shift release; Tab reaches the toolbar; a screen reader says "Highlighted in Green".
4. Ctrl/Cmd+A → no highlight. Alt+drag → today's toolbar.
5. Select across two blocks, inside a callout, a code block and over LaTeX → highlighted. Select exactly a saved highlight → recolour/remove toolbar, nothing saved. Select across a highlight's edge → today's toolbar.
6. Undo removes just the new highlight; Note and Explain from the post-save toolbar work. Open Mentor: the mode stays on and works. Next lesson: still on. New tab: off, same colour. Move a detached highlight with the mode on → "Move highlight here" as today.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason. (No `"use server"` file changed.)
