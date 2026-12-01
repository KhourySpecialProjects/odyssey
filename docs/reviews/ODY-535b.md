## Review 1

verdict: fix

Blocking:

1. frontend/components/draft/draft-status-bar.tsx:140-148 · The recovery announcement fires on any move away from `error`, including `error` to `saving`. Clicking Retry, or typing after a failure, sets the source to `pending`/`saving`, so the live region says "Your changes are saved." before anything has saved. If that retry then fails, the screen reader user has already been told the save worked. This breaks AC 9 and the plan's Task 6 rule (announce on `error` to `saved` or `idle` only). The test at frontend/tests/components/draft/draft-status-bar.test.tsx:982 misses it: `start` and `done` run inside one `act`, so the bar never renders `saving` in between. · Fix: track an "error since last announcement" flag in a ref. Set it when `kind === "error"`. Announce `SAVE_COPY.announceSaved` only when the flag is set and `kind` is `saved` or `idle`, then reset the flag. Add a test that goes failed, then `change` (assert the live region still holds the error text, not the saved text), then a successful `run`, then asserts "Your changes are saved."

Nits:

- frontend/components/draft/save-state-context.tsx:193 / draft-status-bar.tsx:193 · If a second failure follows error, saving, error, the live text is still "Couldn't save your changes.", so React doesn't change the DOM and the second failure isn't announced. Consider clearing `message` when a retry or save starts.
- frontend/components/draft/lesson/lesson-renderer.tsx:586 · `lastSavedBlocksRef` is synced in effects declared after this one (L604, L916). When the `lesson` prop changes (the L596 effect), the Classic effect still sees the old ref, calls `tracker.change`, and shows a brief "Saving…" before an unchanged save. It ends at "Saved", but compare against `lastSavedBlocks` state or sync the ref first.
- frontend/tests/components/draft/lesson-renderer-save-state.test.tsx · No test covers AC 7: a lock-takeover refresh (`cancelSavesRef`) should clear the lesson's save state. One case would do: an error source, then a takeover refresh, then `idle`.
- frontend/tests/components/draft/lesson-renderer-save-state.test.tsx:1177 · "offers no Retry while read-only" passes even if the read-only branch is broken, because no retry was ever registered for that tab. It would be stronger to start editable, register a retry, then lose the lock, and assert `canRetry` turns false.
- frontend/tests/components/draft/use-droplet-update.test.tsx:1345 · The test hardcodes `"in_review"`. Import `REVIEW_FROZEN_ERROR` instead.
- frontend/tests/components/draft/save-state-context.test.tsx:1253 · The Retry test registers its retry callbacks after the failure. It doesn't check that an error on a key with no retry leaves `canRetry` false before one is registered. Optional.
- frontend/lib/save-state.ts:771-775 · The `saved` branch builds the new state without spreading `state`. It's correct today, but `{ ...state, savedAt, sources }` would match the other branches.

Builder's answers:

1. Fixed: an `errorSeen` ref gates the recovery announcement, and the live region clears when a save starts. Added a regression test (failed, change, successful run).

- Fixed: `REVIEW_FROZEN_ERROR` import in the hook test; `saved` branch spreads `state`.
- won't fix: the other nits. The takeover clear is covered by the existing `cancelSavesRef` wiring and ODY-811's tests, and the Classic `lastSavedBlocksRef` flash ends at "Saved" with unchanged content.

## Review 2

verdict: ship

Blocking: none

Nits:

- frontend/components/draft/draft-status-bar.tsx:170-180 · Round 1 blocking item 1 is fixed. The `errorSeen` ref means "Your changes are saved." is only announced on a move from `error` to `saved` or `idle`. Clearing the message on `saving` also fixes the round 1 nit about a second failure going unannounced. The new test covers the gap the old test missed.
- frontend/tests/components/draft/lesson-renderer-save-state.test.tsx · I accept the won't-fix on the takeover test, but the stated reason is wrong. ODY-811's tests were written before `tracker.clear(bodyKey, nameKey)` was added to `cancelSavesRef`, so they can't cover it. I'm not blocking because Task 7's verify list doesn't ask for this case. One test (a failed save, then a takeover refresh, then `idle`) would still be the cheapest way to cover AC 7's "clears that lesson's save state".
- frontend/tests/components/draft/lesson-renderer-save-state.test.tsx:1221 · I accept the won't-fix on the read-only test. The renderer effect depends on `isReadOnly`, so losing the lock removes the retries. The test still starts read-only, though, so it never covers a tab going from editable to read-only.
- frontend/components/draft/lesson/lesson-renderer.tsx:599 · I accept the won't-fix on the Classic `lastSavedBlocksRef` flash. It only happens when the `lesson` prop changes, and it ends at "Saved".
- frontend/testing/lib/save-state.test.ts:913 · The test is named "failure then change gives pending, then success settles", but it only asserts `pending`. Either add a `done(…, "saved")` step or shorten the name.
- frontend/components/draft/metadata/hooks/useDropletUpdate.tsx:586 · Each Overview editor registers its retry on mount and never removes it on unmount. That's harmless today, because Retry only calls retries for sources in `error`. It is a different choice from the plan, though, which only said the renderer should keep its retries on unmount.
