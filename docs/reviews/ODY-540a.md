# ODY-540a reviews

## Review 1

```
verdict: fix

Blocking:
1. frontend/components/ui/badge.tsx:143,157,174 and frontend/components/ui/tabs.tsx:251,258 · The badges and tabs have no working font size. `text-meta`, `text-label` and `text-ui` aren't defined on this branch: `frontend/tailwind.config.ts:46-55` only extends `5xl` to `9xl`, and those names arrive in 539a, which isn't in this stack. On top of that, `cn()` is plain `twMerge` (`frontend/lib/utils.ts:13-15`), which reads an unknown `text-*` as a text colour. So `text-meta` gets dropped by `text-info`/`text-warning`/… (status), `text-meta` and `text-label` get dropped by `text-muted` (focus and tag), and `text-ui` gets dropped by `text-muted` (tab triggers). The result is 24px-high (`h-6`) status, tag and focus chips, tab labels and count badges that inherit the body size (16px). The legacy Badge was `text-xs`. Even after 539a adds the keys, twMerge will keep stripping them in every `cn()` path, so they never take effect. The tests don't catch this because they check colour classes only. · Fix: in this PR, use sizes that exist (`text-xs` for status/tag/focus/count, `text-sm` for the tab trigger), and don't touch `tailwind.config.ts` (the ticket forbids it). Add a one-line test that the status/tag chip and tab trigger keep a font-size class after `cn()`. Long term: swap to the named scale in 539a, and extend `cn()` there with `extendTailwindMerge` (add the custom names to the `font-size` class group).

Nits:
- frontend/package-lock.json:5697-5726 · The new `@radix-ui/react-tabs` entry has no `"license": "MIT"`, but its neighbours (such as `react-toggle`) do. That suggests the entry was hand-edited instead of written by npm. Re-run `npm install @radix-ui/react-tabs@^1.2.1` with npm 10.7.0 and confirm `npm ci --dry-run` is clean. Also mention in the PR that npm 10.7.0 stripping about 30 `libc` fields is expected churn.
- frontend/components/ui/tabs.tsx:1,311 · `TabLinks` sits in a `"use client"` file, so the "Server-safe" doc comment is misleading: it always ships as a client component. Either move it to its own file without the directive or reword the comment.
- frontend/components/ui/tabs.tsx:312-337 · `TabItem.disabled` is silently ignored by `TabLinks`, and the `disabled:` classes in `tabClass` can never apply to a link. Either omit `disabled` from the `TabLinks` item type or render the disabled item as a non-link with `aria-disabled`.
- frontend/components/shared/selector.tsx:63 · `aria-label="Sections"` is hard-coded for every caller. The faculty page (`app/(general)/faculty/page.tsx:35`) would read better with something like "Faculty content". Consider an optional `aria-label` prop that defaults to "Sections".
- frontend/components/ui/empty-state.tsx:224 · `{action && …}` renders a stray `0` if a caller passes a numeric node. Use `{action != null && …}` instead (the same applies to `message` if it can be `""`).
- frontend/components/ui/badge.tsx:83 · `neutral: "border …"` repeats the `border` already in `base`. Drop it from the tone string.
- docs/reviews/ODY-537.md:9 · Adds only a blank line to another ticket's review file. Revert it to keep the diff scoped.
- Ticket Task 15 · There's no mention yet of `components/admin/statistics-selector.tsx` as a deletion candidate. Make sure it's listed in the review card or PR description (don't delete it).
```

Builder's answer, round 1:

1. Fixed. Checked that `text-meta`, `text-label` and `text-ui` don't exist here and that `twMerge` drops them. The code now uses `text-xs` and `text-sm`, with tests for both. 539a can move to the named scale and extend `cn()`.

- Lockfile: npm 10.7.0 wrote the entry; it was not hand-edited. `npm ci --dry-run` is clean. The `libc` churn will be mentioned in the card.
- Fixed: `TabLinks` comment no longer says "Server-safe", and its item type omits `disabled`.
- Fixed: `empty-state` uses `!= null`; the `neutral` tone no longer repeats `border`.
- Won't fix: the hard-coded `Sections` label on the deprecated `AdminSelector`; the wrapper is meant to keep the same props.
- Won't fix: the blank line in `ODY-537.md`; it makes `prettier --check` pass, which CI needs.
- The `statistics-selector.tsx` deletion request goes in the card.
