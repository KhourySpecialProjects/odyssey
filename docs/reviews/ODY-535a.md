## Review 1

verdict: ship

Blocking: none

Nits:

- frontend/tests/components/draft/draft-layout-shell.test.tsx:60 · The test only adds the `useSharedSentFeedback` mock. Nothing checks that the shell renders `DraftStatusBar` as the first child inside `ReviewFrame`, before `{children}`. Add one assertion, for example that the "Draft" pill text appears.
- frontend/components/draft/draft-status-bar.tsx:122 · `DraftStatusBar` accepts `user` and `isAuthor` but doesn't use them. That's expected, since PR 2 (`isFrozenFor`) will use them. A one-line note would stop someone removing them in the meantime.
- frontend/components/draft/draft-status-bar.tsx:56 · `useStatusInput` runs separately in `DraftStatusPill` and `DraftBanner`, so `useSharedSentFeedback` is read twice. It's cheap and keeps the pieces separate, which the plan wants for later rearranging. Computing it once in the bar and passing it down would also work.
- frontend/tests/components/draft/draft-status-bar.test.tsx:373 · The `as any` casts on `droplet` and `user` could be `Pick<Droplet, ...>` and `Pick<User, "roles">`. The real props types are already narrow.
- frontend/tests/components/ui/callout.test.tsx:508 · The tone `it.each` checks only the background class. Adding the border token to each row would also cover the border token.
- Scope · This diff is PR 1 only (Tasks 1–3). The save-state acceptance criteria are delivered by PR 2.
