title: Overview scan spelling check works offline, with no AI call (ODY-924)
risk: 🟡 test on dev
kind: major
---
## Walkthrough

The Overview scan's "Spelling and grammar" check no longer calls AI. It flags a word only when it is one or two letters away from a real word ("teh", "recieve"). It skips product names, words used in the lesson's code, and words used 3 or more times. It still runs when the monthly AI budget is used up. Creators and reviewers see fewer false flags in the scan.

## Changes

| Layer / Files | Summary |
| --- | --- |
| **Typo finder**<br>`frontend/lib/overview-scan/spelling.ts`, `frontend/testing/lib/overview-scan/spelling.test.ts` | Adds `spellingContext` and `likelyTypos`. A word is flagged only if it is not in the dictionary but a real word is one or two edits away. Capitalised mid-sentence words, hyphenated words and words in code pass. The AI double-check code is removed. |
| **Check rule**<br>`frontend/lib/overview-scan/rules/content.ts`, `frontend/testing/lib/overview-scan/rules/content.test.ts` | `spellingFlags` reads the whole lesson's text and code once, then flags typos per block. Each flag keeps its `words` so the "Go to lesson" link can highlight them (ODY-913). The rule text now describes the new behaviour. |
| **Word lists and limits**<br>`frontend/lib/overview-scan/config.ts`, `frontend/lib/overview-scan/text.ts`, `frontend/package.json`, `frontend/package-lock.json` | Adds three cspell word lists (software terms, companies, full-stack) and a few tech words. Removes the AI word limit and timeout settings and the unused `sentenceAround`. Bumps `RULES_VERSION` to 2026-12-03. |
| **Removed AI tests**<br>`frontend/testing/lib/overview-scan/rules/spelling-ai.test.ts` | Deleted with the AI double-check it tested. |

## How it flows

```mermaid
sequenceDiagram
  participant C as Creator
  participant S as Scan run
  participant R as spellingFlags
  participant X as spellingContext
  participant T as likelyTypos
  C->>S: runs the Overview scan
  S->>R: spellingFlags(doc)
  R->>X: all text blocks and all code
  X-->>R: code words and word counts
  loop each text block
    R->>T: likelyTypos(text, context, code)
    T-->>R: words one or two edits from a real word
  end
  R-->>S: one flag per block, with its words
```

**Estimated review effort:** 3 (Moderate) · ~25 minutes
**Merge risk:** Medium. A scan now flags a different set of words, and it adds three cspell word-list packages to the frontend.
**Depends on:** nothing
**Overlaps:** `claude/ody-876-no-repeats-quote-develop` also changes `frontend/lib/overview-scan/config.ts` (the same `RULES_VERSION` line, set to the same value, so it merges cleanly).
**Suggested reviewers:** `AwadBuisir10`, `JaylenZeng`
**Note:** The AI spend note in `docs/agent/backend-architecture.md` (ODY-904, "shares this budget") still describes `confirmMisspellings`. The `budget-check` and `usage` routes stay; the scan just no longer calls them. Left for a follow-up.
**Note:** Rebuilt on today's develop. Develop's ODY-913 `words` on each spelling flag is kept.

## How to test on dev

1. Make a droplet lesson containing "teh", "recieve" and a product name like "Tailwind" → run the Overview scan; "teh" and "recieve" are flagged and the product name is not.
2. Use the same unusual word in 3 places → it is not flagged.
3. Put a made-up word only in a code block, and also in the text → it is not flagged.
4. With the AI budget used up (cap set to $0 in the admin) → the spelling check still runs.
5. Click "Go to lesson" on a spelling flag → the lesson opens with the misspelled word highlighted.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
