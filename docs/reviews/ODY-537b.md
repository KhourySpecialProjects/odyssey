# ODY-537b review

## Review 1

```
verdict: fix

Blocking:
1. frontend/lib/callout-color.ts:3 (with frontend/app/globals.css:243-249) · Deleting `.dark .bg-sky-50 { background: rgb(15 23 42) !important }` and the `.dark .bg-sky-50 * { color: white }` rule leaves stored default callouts unreadable in dark mode. Strapi's `callout.color` defaults to `"bg-sky-50"` (backend/src/components/droplets/callout.json:25). BlockNote still writes `"bg-sky-50 dark:bg-sky-200"` (frontend/lib/blocknote/convert-blocks.ts:362). `./lib/**` is in the Tailwind content globs, so both classes are still generated. `calloutColor()` passes them through unchanged, so lesson-renderer, draft callout.tsx and presentation-block-renderer draw a sky-50 or sky-200 background under dark-theme light text. That breaks the Task 5 check "a callout is an info tint with readable text" and the ticket's AA requirement. · Fix: in `calloutColor`, map any value that starts with `bg-sky-50` to `"bg-info-soft border-info-border text-fg"`, the same way the legacy purple value is mapped. Also change convert-blocks.ts `default` (and `"more-information"`) to the token string, and update `testing/lib/blocknote/convert-blocks-coverage.test.ts:484,529,541` to match.
2. frontend/lib/callout-color.ts:1-7 · New behaviour with no test. Nothing checks that the legacy purple value maps to the info token, that other colours pass through, or that null/undefined return a falsy value (callers depend on that for `||` fallbacks). · Fix: add `tests/lib/callout-color.test.ts` covering the legacy purple value, a `bg-sky-50*` value (after fix 1), `bg-red-300` passthrough, and `undefined`/`null`.
3. frontend/app/globals.css:~682 vs ~812-818 · Dark-mode regression: `.hljs-variable.language_` (specificity 0,2,0, keyword token) is now beaten by the later `.dark .hljs-variable` (also 0,2,0, `--tok-number`). In dark mode `this`/`self` turn blue instead of the keyword red. Before this diff, `.dark .hljs-variable.language_` (0,3,0) won. · Fix: move the five-token rule set after the `.dark .hljs-*` block, or add `.dark .hljs-variable.language_` to the keyword selector list.

Nits:
- frontend/lib/callout-color.ts:2 · `["bg","purple","300"].join("-")` hides the class from the guard for no reason. `lib` isn't scanned, so write the literal and add a comment.
- frontend/lib/blocknote/convert-blocks.ts:360 · New BlockNote Information callouts are still saved as the purple class. They render correctly only because `calloutColor` maps it, so stored data keeps accumulating the legacy value (covered if fix 1 changes the map).
- frontend/components/ui/callout-icons.tsx:25 · `case "purple"` is now only reachable for unmapped legacy data, since every caller goes through `calloutColor`. Remove it or add a comment.
- frontend/components/admin/users/authorized-user.tsx:452 · `hover:bg-accent-soft` matches the base `bg-accent-soft`, so hovering does nothing (the old purple hover darkened). Use `hover:bg-accent-soft-border` or drop the hover class.
- frontend/app/(general)/about/page.tsx:78,123 · `light:border-transparent` and `border-info-border` set the same property. Keep one so the light-mode border is clear.
- frontend/testing/lib/design-tokens.test.ts:767-793 · The Mentor pairs leave out `mentor-notice.tsx`'s `text-slate-900` / `dark:text-slate-100` on `bg-mentor-soft`. Add them so the "every Mentor text/background pair" claim in Q3 is fully covered.
```

Builder's answers to review 1: blocking 1-3 fixed in 33d1661c (calloutColor maps `bg-purple-300` and `bg-sky-50*` to the info token, convert-blocks writes the token, `tests/lib/callout-color.test.ts` added, `.dark .hljs-variable.language_` keeps the keyword colour). Nits fixed except: `LEGACY_INFO` join trick replaced by the plain literal; `case "purple"` removed.

## Review 2

```
verdict: fix

Blocking:
1. frontend/components/presentation/presentation-block-renderer.tsx:140 · Dark-mode regression for every non-info callout in presentation mode. The callout body changed from `text-slate-900` to `text-fg`. The shell supports dark mode (presentation-shell.tsx:5, `dark:bg-[#191919] dark:text-white`), so `text-fg` turns light there. The stored pastel colours (`bg-blue-300`, `bg-orange-300`, `bg-green-300`, `bg-amber-300`, `bg-red-300`, `bg-sky-100`) are still passed through unchanged by `calloutColor`, so their text becomes light-on-pastel. That breaks the ticket's "every text and background pair passes WCAG AA". Before this diff, `text-slate-900` kept them readable. Only the info callout needs `text-fg`, and it already gets it from `INFO_CALLOUT` on the outer div. · Fix: keep `text-slate-900` on the inner div unless the colour is the info token, e.g. `className={cn("flex-1", calloutColor(block.color) !== INFO_CALLOUT && "text-slate-900")}`.

Nits:
- frontend/components/draft/lesson/add-tools.tsx:95, block-toolbar.tsx:173, lesson-renderer.tsx (draft):776, callout-type-tool.tsx:122, lib/blocknote/convert-blocks.ts:360,362 · The string `"bg-info-soft border-info-border text-fg"` is copied by hand in 6 places, even though `INFO_CALLOUT` is exported from `lib/callout-color.ts`. Import the constant so the stored value and the mapping can't drift apart.
- frontend/components/droplets/lessons/lesson-renderer.tsx:644 and frontend/components/draft/lesson/blocks/callout.tsx:63 · The `|| INFO_CALLOUT`-style fallbacks repeat the literal too. Same fix: use `INFO_CALLOUT`.
- frontend/app/(general)/about/page.tsx:78,123 · `hover:border-sky-600` is a raw palette colour next to the new info tokens. Consider `hover:border-accent` (only if the ticket wants this card fully tokenised).
```

Builder's answers to review 2: blocking 1 fixed in 2e4fae09 (the presentation callout body keeps `text-slate-900` unless the colour is the info token). `INFO_CALLOUT` is now used in place of the copied string for stored colours and fallbacks. Not changed: `hover:border-sky-600` on the about page (out of this ticket's scope).

## Review 3

```
verdict: ship

Blocking: none

Nits:
- frontend/components/presentation/presentation-block-renderer.tsx:135-144 · `calloutColor(block.color)` runs three times in one case. Store it once in a `const` so the outer class, the icon and the `!== INFO_CALLOUT` check use the same value. The review 2 blocking fix is in place: pastel callouts keep `text-slate-900` and the info callout gets `text-fg`.
- frontend/testing/lib/blocknote/convert-blocks-coverage.test.ts:484,529,541 and frontend/tests/components/ui/tiptap/callout-type-tool.test.tsx:58-61 · The tests type out `"bg-info-soft border-info-border text-fg"` by hand. Importing `INFO_CALLOUT` would keep them in step with `frontend/lib/callout-color.ts`.
- frontend/app/(general)/about/page.tsx:78,123 · I accept leaving `hover:border-sky-600` out of scope. It isn't a purple class, and the ticket doesn't ask to tokenise this hover state.
```
