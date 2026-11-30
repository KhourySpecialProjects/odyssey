## Review 1

verdict: fix

Blocking:

1. frontend/testing/lib/tailwind-classes-guard.test.ts:10,49-57 · Under Decision Q6 the ticket asks this PR to extend the guard so the hex count can only go down. The diff never touches the file. The current check is `count <= HEX_BASELINE` (1275), so the count can drop and later climb back to 1275 without failing. That is a ceiling, not a ratchet. Also, Q6 is the only reason the grey alias may skip a codemod, and nothing in this PR ties the two together. · Fix: make it a real ratchet. Assert `expect(count).toBe(HEX_BASELINE)`, or add a second assertion that fails when `count < HEX_BASELINE` with the message "lower HEX_BASELINE to <count>". Set the baseline to the current count.

Nits:

- frontend/tailwind.config.ts:65-73 · Every shadow is now `var(--shadow-*)`, which Tailwind can't parse into `--tw-shadow-colored`. Coloured shadows therefore stop doing anything. The one use is `dark:shadow-blue-500/10` in components/ui/blocknote/blocks/notebook-code-block.tsx:223. Mention it in the PR as an intended change, or leave it for 539b.
- frontend/lib/utils.ts:19-31 · `CUSTOM_FONT_SIZES` repeats the `fontSize` keys in tailwind.config.ts. The test does catch any drift. Exporting the list from one place, imported by both files, would remove the test that exists only to keep the copies in sync.
- frontend/lib/utils.ts:36-38 · The `duration` and `max-w` additions to twMerge have no `cn()` test. Add one `it.each` row each, e.g. `cn("duration-200","duration-fast")` → `"duration-fast"`.
- frontend/testing/lib/tailwind-scale.test.ts:133-163 · The radius, shadow and grey-alias tests just re-read config constants, which .claude/rules/testing.md says not to test. The rem / ≥0.75rem check is the one that guards real behaviour. Consider keeping only that one.
- frontend/testing/lib/tailwind-scale.test.ts:116-124 · These `cn()` cases fit in the existing frontend/testing/lib/utils.test.ts as one `it.each` table, rather than in a new file.

Builder answer: finding 1 fixed (ratchet now asserts equality, baseline 1275 is the current count). Nits: added the duration/max-w `cn()` test; the coloured-shadow change (`dark:shadow-blue-500/10`) is for the PR text; the other nits are left as is.

## Review 2

verdict: ship

Blocking: none

Nits:

- docs/reviews/ODY-539a.md:1 · This review log is part of the diff, so it would be committed with the PR. CLAUDE.md says to keep plan docs untracked, and the ticket doesn't ask for this file. Drop it from the commit unless the team wants review logs in the repo.
- frontend/tailwind.config.ts:86-94 · Every shadow is now `var(--shadow-*)`, so `dark:shadow-blue-500/10` in components/ui/blocknote/blocks/notebook-code-block.tsx:223 no longer does anything. The fix belongs in 539b.
- frontend/lib/utils.ts:42-54 · `CUSTOM_FONT_SIZES` is still a second copy of the `fontSize` keys, held in sync by a test. Accepted as left for now.
- frontend/testing/lib/tailwind-scale.test.ts:182-213 · The radius, shadow and grey-alias tests still only re-read config constants. Accepted as left for now.

Round 1 blocking finding 1 is fixed. The guard now asserts `expect(count).toBe(HEX_BASELINE)`.
