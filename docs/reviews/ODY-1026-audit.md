# Audit: Auto-highlight while the mode is on (ODY-1026, 947d)

- Date: 2026-12-04
- Branch: `claude/ody-1026-auto-highlight` @ `9eb4187b2`
- Base: `claude/ody-1025-highlight-mode-switch` @ `b09b28dde`
- Files changed: 6 (+508 / -59): `highlight-layer.tsx` (+189 / partly moved), `selection-toolbar.tsx` (+7), `lib/selection/index.ts` (+2), `lib/selection/use-selection-end.ts` (+4), `highlight-layer.test.tsx` (+355), `selection-toolbar.test.tsx` (+10)
- Method: read the 947d diff and the code around it (`lesson-renderer.tsx` save path, `lib/highlight-regions.ts` drawing, `lib/selection/*`). Wrote scratch tests in `frontend/tests/zz-audit/c1.test.tsx` (not committed): a stateful parent that saves the way `LessonRenderer.saveHighlight` does (temp highlight drawn at once, real id later), and deferred-save race tests. Checked the key DOM behaviour in real Chromium (Playwright). Did one mutation run. Ran `npx jest tests/components/droplets lib/selection testing/lib` (153 suites, 3457 tests, all pass), `tsc --noEmit` and `eslint` on the changed files. No validator subagent was run; C1 was validated directly in jsdom and in Chromium instead.

**Verdict: fix before merge.**

The core promise of the ticket, "save, then open the toolbar on the new highlight with Note, Explain and Undo", does not happen in the real lesson. The lesson draws the temporary highlight as soon as the save starts, and drawing it splits and replaces the selected text nodes. That empties the live selection, so the "reader started another selection" guard always fires and the function returns before opening the toolbar. The highlight is saved and "Highlighted in Green" is announced, but no Undo toolbar appears. The branch's tests miss it because their `onHighlight` mock never changes `highlights`. The rest of the work is careful: fallbacks, mode-off behaviour, a11y and render cost all check out.

## Confirmed findings

### Critical

**C1. The Undo toolbar never opens after an auto-save in a real lesson**

- Files: `frontend/components/droplets/lessons/highlight-layer.tsx:503`, `:520`; cause in `frontend/components/droplets/lessons/lesson-renderer.tsx:294` (optimistic `setHighlights`) and `frontend/lib/highlight-regions.ts:216-220` (`splitText` then `replaceWith`).
- What happens:
  1. Mode on. The reader drags over "SQL" and releases.
  2. `autoHighlight` stores `picked = "SQL"` and calls `onHighlight`.
  3. `LessonRenderer.saveHighlight` adds a temp highlight (id -1) before awaiting `createHighlight`. React commits it, and the region redraws: `drawHighlight` splits the text node and calls `text.replaceWith(span)`. Removing the node moves both live-range boundaries to the parent, so the selection now reads as `""`.
  4. The save resolves. `window.getSelection().toString()` is `""`, which is not `picked`, so the function returns at line 520. No toolbar, no Undo, no Note or Explain shortcut. (The announcement at 518 has already been made.)
- Evidence:
  - Scratch test `AUDIT-C1 opens the Undo toolbar after a save that draws a temp highlight first` fails. Logged while the save was pending: `selection while pending: "" collapsed: true`. The DOM after the save shows the green highlight and the live region saying "Highlighted in Green", but no toolbar.
  - Real Chromium, the same steps as `drawHighlight` on `<p>Learn SQL today</p>` with "SQL" selected: `{ before: 'SQL', after: '', collapsed: false }`. Browsers behave like jsdom here.
  - Mutation: with line 520 removed, `AUDIT-C1` passes. So the guard is the only thing in the way.
- Suggested fix: don't use the selection text as the "nothing new happened" signal. Bump a counter in `selecting.current` on every pointerdown in the layer and on every Shift+select keydown, and read it before and after `await onHighlight(...)`. If it hasn't changed, clear the selection and open the toolbar on the saved ids. Build the anchor again from the drawn piece (`highlightToolbar(piece, region, home, id)`, found by `data-highlight-id`) rather than reusing the pre-save `next.anchor`, because the text has been redrawn by then.
- Test that would catch it: `AUDIT-C1` as a real test. Its `onHighlight` should add a temp highlight to `highlights` at once, wait on a deferred promise, then swap in the saved id, like `LessonRenderer` does. Keep a deferred-save case for "newer selection left alone" next to it (see W2).

### Warnings

**W1. Today's toolbar can open while an auto-save is still pending**

- Files: `highlight-layer.tsx:353`, `:380`.
- What happens: the quiet window after a mouse release is `MULTI_CLICK_DELAY_MS + SELECTION_DELAY_MS` (450 ms). The save starts at about 300 ms. If it is still pending after 450 ms and any `selectionchange` fires, `readSelection` runs with the old selection still there and opens the colour toolbar (kind `selection`) over the text being saved. Once the save resolves, it is replaced by the Undo toolbar (when C1 is fixed). Clicking a colour in that window calls `handleApplyColor`, which sends a second save for the same text. In prose this is hidden today only because C1 empties the selection. It can show in a code editor, where CodeMirror puts the DOM selection back after redrawing its marks, and it will show in prose once C1's fix keeps or restores the selection. The redraw itself fires the `selectionchange`, at about 300 ms plus the render time, so the 150 ms debounce lands right at the 450 ms edge.
- Evidence: scratch test `AUDIT-S1 no toolbar flashes between release and save` (deferred save; one `selectionchange` at 600 ms) fails. The colour toolbar is present with "Highlight Green" pressed. In the browser, the CodeMirror path is plausible but was not reproduced.
- Suggested fix: set `selecting.current.saving = true` around the `await`, and skip `readSelection` in the `useSelectionChange` callback while it is set (along with `held` and `quietUntil`).
- Test: `AUDIT-S1` with the stateful parent from C1.

**W2. Nothing tests the "newer selection made while saving" guard (round 2 nit, confirmed)**

- Files: `highlight-layer.tsx:519-520`, `frontend/tests/components/droplets/highlight-layer.test.tsx`.
- What happens: if the guard is removed, a selection made during a slow save is wiped and replaced by the old highlight's toolbar. No branch test fails.
- Evidence: mutation run with line 520 replaced by a comment. The branch suite still passes (`highlight-layer.test.tsx` all green). Scratch `AUDIT-R1 a newer selection made while saving is left alone` fails under the mutation and passes on the real code.
- Suggested fix: add `AUDIT-R1` (deferred save, press, new selection, resolve, assert the new selection survives and no Undo toolbar opens). Write it against the C1 fix's counter so it stays meaningful.

### Notes

**N1. A selection that ends outside the layer gets no toolbar at all in the mode.** `highlight-layer.tsx:344-353` and `use-selection-end.ts:49-54`. The press starts inside the layer, so the quiet window suppresses `readSelection`. `useSelectionEnd` sees `kind: "outside"` and never calls back. With the mode off, the same drag opens today's toolbar for the part inside the lesson. A triple-click on the last paragraph can do this too, if the browser ends the range at the next node after the lesson. Q1 says to ignore these for auto-highlight, but the ticket's fallback list implies the toolbar should still be reachable. Suggest calling `readSelection()` when `useSelectionEnd` would have seen `outside`. Found by reading the code; not run in a browser.

**N2. Two announcements for one auto-save.** `lesson-renderer.tsx:286` still toasts "Highlight saved" (the toast region is live), and the layer announces "Highlighted in Green" (`highlight-layer.tsx:518`). Screen reader users hear both. Consider passing an option so `handleHighlight` skips the toast on the auto path.

**N3. A partly failed multi-block save still announces success.** If one segment's save returns `null`, `highlightIds` keeps only the saved ids, and Undo deletes exactly those, which is correct (Q7). But "Highlighted in <Colour>" is still announced next to the "Failed to save highlight" toast. Consider "Highlighted part of the selection" when `highlightIds.length < drafts.length`.

**N4. Shift held through a window switch leaves `held` stuck.** `highlight-layer.tsx:355-361`. If the reader presses Shift+Arrow and then switches window before letting go of Shift, there is no keyup, so `held` stays true. Until the next pointer press, every `selectionchange` is skipped, so the screen-reader and Ctrl+A fallback toolbar doesn't open. Resetting `held` on `window` `blur` fixes it. Found by reading the code.

**N5. A stale toolbar stays put during a keyboard selection.** With a toolbar open, extending a new selection with Shift+arrows doesn't move or close the old toolbar until Shift is released, because `readSelection` is skipped and `useDismiss` only closes on a pointer press or Escape. This is cosmetic.

## Disputed or not reproduced

- Double fire from `useSelectionEnd` and the layer's tracker: not reproduced. The layer's tracker only sets `held`, `quietUntil` and `onToolbar`, and only `useSelectionEnd` calls `autoHighlight`. The branch tests "saves once for a double click" and the Shift cases hold, and scratch `AUDIT-R3` (two drags while the first save is pending) ends with exactly one toolbar.
- Unmount during a pending save: `AUDIT-R2` throws nothing. After C1's fix, the post-save `removeAllRanges` could clear a selection on the next page if its text matches. With a counter (C1's fix), the effect cleanup can bump it to rule that out.
- Lesson switch during a save: the lesson page is a dynamic segment, so the layer remounts per lesson. A stale `home` is not reachable. Not run.
- Keyboard-only Tab to the toolbar after `removeAllRanges`: whether Tab starts from the cleared caret depends on caret browsing in the browser, and jsdom can't show it. Scratch `AUDIT-K1` confirms that focus is not moved on auto-save. The Tab order itself needs a manual check with caret browsing on.

## Checked and clean

- Races (focus 1): the settle timer can't open a toolbar mid-drag, because `held` blocks it and the existing "does nothing while the pointer is still down" test covers it. Toolbar-button presses are excluded through `onToolbar`, since the toolbar is portaled inside the layer root. The only race defects are C1, W1 and W2.
- Merge and fallback (focus 2): any `merge`, or a same-colour `inside` in any segment, falls back to the toolbar. An exact match of every segment returns `kind: "highlight"`. A mix of exact and new segments saves on top in another colour, the same as mode-off `handleApplyColor`. Selections with no non-blank text give no segments and no toolbar. KaTeX text reading is shared through `toolbarFor`, unchanged.
- Undo (focus 3): `handleDelete` passes exactly `highlightIds`. Those come only from the saves that succeeded, so a failed segment isn't deleted or kept as a temp id. No merges are ever auto-saved, so Undo can't drop a merged note.
- Mode off (focus 4): `auto` is false, the tracker effect and `useSelectionEnd` are off, and `readSelection` matches the old one line for line (`toolbarFor` returns `null` where the old code called `setToolbar(null)`). The pre-existing tests were only moved onto shared helpers, and none of their assertions were removed. The `generic-block-renderer` tests are unchanged and pass.
- A11y (focus 5): the live region is `aria-live="polite"` with no `role="status"`, and a keyed span re-announces repeats. The toolbar opens without taking focus (branch test, and `AUDIT-K1` for the keyboard). The screen reader fallback works because no pointer or Shift event sets `held`.
- D2 and render cost (focus 6): only `HighlightLayer` subscribes to the mode store. `useSelectionEnd`'s `pointerDown` state re-renders the layer twice per press, not on mousemove or selectionchange, and `children` keep their identity, so the lesson blocks don't re-render. `LessonRenderer` is untouched.
- Version constraints (focus 7): no new hex or arbitrary Tailwind values (`sr-only` only), and the guard baselines are untouched. `tailwind-classes-guard` and `strapi-response-format-guard` pass. `eslint` is clean on the diff (one older warning at `highlight-layer.tsx:758`, outside 947d). `tsc` reports one error in `tests/components/droplets/droplet-lesson-wrapper.test.tsx:83`, which comes from the base branch and is untouched by 947d.
