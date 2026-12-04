title: Notes find their text: jump, ring and two-way hover (ODY-1023)
risk: 🟡 test on dev
kind: major
---
## Walkthrough

A learner can click the quote on a note in the Notes panel to jump to its highlighted text in the lesson, which flashes and keeps a ring while the note is hovered or focused. Hovering a highlight that has a note lights that note's card. General notes, and notes whose text is gone, don't jump. The PR base is `feature/ui-overhaul`.

## Changes

| Layer / Files | Summary |
| --- | --- |
| **Jump and flash**<br>`lib/show-marks.ts`, `testing/lib/show-marks.test.ts` | New `showHighlight(root, id)` centres the highlight's text (or its code block) and flashes it, or returns "missing". Flashes are now tracked per class, so a lesson flash no longer cancels a Review flash. |
| **Hover state**<br>`stores/note-link-store.ts` | Small store with `lit` and `setLit`, plus the ids that notes link to. Only the lit cards and a tiny component read it, so the lesson doesn't re-render on hover. |
| **Ring on the text**<br>`note-taking/note-text-links.tsx`, `droplet-lesson-wrapper.tsx`, `tests/components/droplets/note-text-links.test.tsx` | Adds `lesson-mark--lit` to the lit highlight's pieces. A piece in a code block outlines the block with `MarkOutline`. `lit` is reset when the lesson changes. |
| **Hover on the text**<br>`highlight-layer.tsx`, `tests/components/droplets/lesson-renderer.test.tsx` | Delegated mouseover and mouseout on the layer root set `lit` only for highlights a note links to, without flicker between pieces of one highlight. |
| **Note card**<br>`note-taking/note-card.tsx`, `notes-bar.tsx`, `tests/components/droplets/note-card.test.tsx` | The quote of a drawn, linked note becomes a "Show in lesson: …" button, with Mentor's "Couldn't find that passage in the lesson." message. Hover or focus sets `lit`, and a lit card gets an accent border. On a phone the panel closes first. |

## How it flows

```mermaid
sequenceDiagram
  participant U as Learner
  participant C as NoteCard
  participant S as showHighlight
  participant L as Lesson text
  participant K as note-link-store
  participant T as NoteTextLinks
  U->>C: clicks the quote
  C->>S: showHighlight root and highlightId
  S->>L: scrollToCenter then flashMarks
  U->>C: hovers or focuses the card
  C->>K: setLit highlightId from note
  K->>T: lit changes
  T->>L: add lesson-mark--lit ring
  U->>L: hovers a highlight with a note
  L->>K: setLit highlightId from text
  K->>C: card is lit
```

**Estimated review effort:** 3 (Moderate) · ~25 minutes
**Merge risk:** Medium. CodeMirror redraws can drop the ring, and hover flicker across pieces of one highlight needed care.
**Depends on:** nothing (base `feature/ui-overhaul`)
**Overlaps:** `note-taking/note-card.tsx` (N8b, ODY-1022); `highlight-layer.tsx` and `droplet-lesson-wrapper.tsx` (947 squad, ODY-1025/1026/1027); `lesson-renderer.test.tsx` (N10, ODY-1024, tests only)
**Suggested reviewers:** `AwadBuisir10`
**Note:** Notes whose text is gone get no jump button (they sit under "Text no longer in this lesson"). On a phone the panel closes before the jump, and `usePanelControls` remembers that close as the Notes panel choice.
**Note:** Known nits: the ring isn't re-applied if the lesson redraws while a note stays lit, and on a phone the "couldn't find" message is hidden because the panel closes first.

**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10192 · backend jest ✓ 799 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 5c85583d

## How to test on dev

1. Open a lesson with a note on a highlight, then click the note's quote in the panel → the text scrolls to the centre and flashes.
2. Hover or Tab to the note card → its text keeps a ring. Hover the highlight in the lesson → the card gets an accent border, and the panel doesn't scroll.
3. Do the same for a highlight in a code block → the whole code block is outlined.
4. Close the expandable that holds a noted highlight and click its quote → "Couldn't find that passage in the lesson." and nothing scrolls.
5. Turn on reduced motion → the jump is instant with no flash.
6. On a phone → clicking the quote closes the full-screen panel and the text scrolls into view.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
