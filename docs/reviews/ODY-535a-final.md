verdict: fix

Blocking:

1. docs/reviews/ODY-535a.md · The review file on this branch isn't Prettier-formatted. `.github/workflows/prettier.yml` runs `npx prettier . --check` on every PR into `develop`, and `.prettierignore` doesn't exclude `docs/`, so 535a fails CI on its own. Checked: `npx prettier --check` on 535a's changed files flags only this file. The fix is commit 8ebe6f12, which is on 535b. That doesn't help if 535a is opened or merged first. · Fix: put the one-line format fix (8ebe6f12) on `claude/ody-535-status-pill`, or run `npx prettier --write docs/reviews/ODY-535a.md` there and commit it.

Nits:

- frontend/tests/components/draft/draft-layout-shell.test.tsx:60 · Still no assertion that the shell renders `DraftStatusBar` before `{children}` inside `ReviewFrame`. The round 1 nit stands.
- frontend/components/draft/draft-status-bar.tsx:89 · `DraftStatusBar` accepts `user` and `isAuthor` but doesn't use them until 535b. That's fine for a stacked PR.
- frontend/components/draft/draft-status-bar.tsx:26 · `useStatusInput` runs in both `DraftStatusPill` and `DraftBanner`, so `useSharedSentFeedback` is read twice. It's cheap and acceptable.
- frontend/tests/components/ui/callout.test.tsx:15 · The tone table checks only the background class, not the border or the title's text token.
- frontend/lib/draft-status.ts:46 · `draftBanner` returns `null` for a published droplet. The plan doesn't say that, but it's reasonable because the draft screen of a published droplet has no live copy.
- Checked and not findings: every token class exists in `tailwind.config.ts` (`text-info`, `text-warning`, `bg-warning-soft`, `border-warning-border`, `border-info-border`, `text-fg`, `text-muted`, `bg-subtle`). `text-ui` is in `CUSTOM_FONT_SIZES`, so twMerge keeps it next to `text-fg`. The live dot's `size-1.5` applies because the Badge is `inline-flex`. Jest (142 tests across the touched suites) and `tsc` pass on this branch.

Acceptance criteria (535a's share): pill labels and the order of the first matching rule are met. The changes-requested banner (reviewer, note, author hint only when `canAddress`) is met. The live-copy banner and "one banner, changes wins" are met. The sidebar "In review" line is removed: met. Badge `live` tone and Callout tests: met. The save-state criteria belong to 535b.

Fixed: formatted docs/reviews/ODY-535a.md with Prettier so `npx prettier . --check` passes on this branch.
