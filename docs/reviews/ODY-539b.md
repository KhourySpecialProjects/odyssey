## Review 1

verdict: fix

Blocking:

1. frontend/components/draft/review/mini-criterion-circle.tsx:37 · The badge dot is `h-2.5 w-2.5` (10px) with a 1px border, which leaves about 8px inside. Changing the glyph from `text-[7px]` to `text-xs` puts a 12px glyph with `leading-none` into that 8px space, so it spills out of the dot on every scored mini circle. That is a layout regression, not one of the "unified values", and the plan asks for each sub-12px site to be checked. · Fix: make the dot big enough for the 12px floor (for example `h-3.5 w-3.5`, and keep `-right-1 -bottom-1`). If the band glyph is too much at that size, drop it from the mini variant, since it is `aria-hidden`.

   Builder: fixed, dot is now `h-3.5 w-3.5`.

Nits:

- frontend/components/voyages/voyage-tree-map.tsx:341 · The branch pill goes from 7px to 12px and also has `tracking-wider uppercase`, inside a map node laid out at a fixed size. Check for overflow or wrapping at 390px.
- frontend/app/(voyages)/v/[slug]/page.tsx:420 · Same check for the `text-[8px]` → `text-xs` pill next to the branch label (8px to 12px in a `shrink-0` chip).
- frontend/components/draft/overview-scan/status-circle.tsx:27 · `size-[15px] text-xs` now matches the non-small branch's text size. Confirm the glyph still sits inside the 15px circle.
- frontend/components/draft/review/comment-card.tsx:221 (also comment-composer.tsx:184, comment-thread.tsx:212 and :512) · `focus:ring-[var(--rc-accent)]/30` → `focus:ring-brand/30` looks the same today, but the ring is no longer tied to the review-comment token. The plan's `focus:ring-[color:var(--rc-accent)]/30` would keep the link.
  Builder: Tailwind 3.4 generates no CSS for opacity on a var (checked by compiling both forms), so `ring-brand/30` is the working option.
- frontend/components/droplets/reports/bug/dialog.tsx:220 · The tooltip moves from 14px (inherited) to 16px (`text-base`). Add it to the PR's visible-changes list.
- frontend/testing/lib/tailwind-classes-guard.test.ts:90 · `DEAD_CLASS` catches `-translate-x-90` but not the unsigned `translate-x-90`.
  Builder: widened to `-?translate-x-90`.

## Review 2

verdict: ship

Blocking: none

Nits:

- frontend/components/draft/review/mini-criterion-circle.tsx:37 · The Review 1 blocker is fixed. The dot is now `h-3.5 w-3.5` (14px), so 12px is left inside the 1px border, and the 12px `leading-none` glyph fits.
- frontend/components/draft/review/comment-card.tsx:221 (also comment-composer.tsx:184, comment-thread.tsx:212 and :512) · I accept the builder's answer: Tailwind 3.4 generates no CSS for opacity on an untyped var, so `focus:ring-brand/30` is the working choice. The ring is now tied to brand, not to `--rc-accent`. Mention that in the PR so a later `--rc-accent` retint doesn't miss it.
- frontend/testing/lib/tailwind-classes-guard.test.ts:16 · I accept the widened `-?translate-x-90`.
- frontend/components/footer/page.tsx:302 · Dropping `scale-x-80` (which generated nothing) is the planned choice, but `md:scale-x-100` went with it. That one did generate a `transform`, so from md up the footer no longer sets `transform`. That changes the containing block for any `fixed` descendants. Confirm nothing in the footer relies on it, or keep `md:scale-x-100` and list it in the PR.
- frontend/components/voyages/voyage-tree-map.tsx:341 and frontend/app/(voyages)/v/[slug]/page.tsx:420 · These still need the 390px overflow/wrap check from Review 1. Do it in the screenshot pass.
- frontend/components/droplets/reports/bug/dialog.tsx:246 · The tooltip goes from 14px to 16px (`text-base`). It still needs to go on the PR's visible-changes list.
- frontend/testing/lib/tailwind-classes-guard.test.ts:16 · The dead-class rule is a fixed list of known names, not the compile-every-class check in plan Task 9. That fits this ticket ("a small set"), but plan AC 539 #2 is not met yet. Say so in the PR rather than closing ODY-527 as fully covered.

## Final review

verdict: fix

Blocking:

1. frontend/testing/lib/tailwind-classes-guard.test.ts:57 · Task 9 and the ticket ask the guard for "no `rounded-[`/`shadow-[`". The guard has no such rule, and 193 `rounded-[…]`/`shadow-[…]` classes remain under components, app, lib and hooks (for example `rounded-[30px]` in admin/search-bar.tsx:45 and `shadow-[0px_0px_4px_#2D7597]` in admin/filter-button.tsx:71). A planted `rounded-[8px]` and a planted `shadow-[0_1px_2px_red]` both pass the guard. · Fix: add the rule. Because 193 sites are left, either sweep them onto the scale in this PR, or (only if Jaylen agrees to defer) add the rule as a ratchet with baseline 193 like `HEX_BASELINE`, and open a follow-up ticket.

   Fixed: added a rounded/shadow arbitrary-class ratchet (`ROUNDED_SHADOW_BASELINE = 193`, fails on a rise and a fall); no sweep, per the developer's choice.

2. frontend/components/ui/badge.tsx:6 · `focus:ring-ring` still generates no CSS. There is no `ring` colour key. Plan §1.3 and Task 8 list it as a 539b call-site fix (`ring-focus`), and ODY-527 fixed this file. Badges still show no focus ring colour. · Fix: change it to `focus:ring-focus`.

   Fixed: `focus:ring-ring` is now `focus:ring-focus`, and the compiled-class check confirms it generates CSS.

3. frontend/testing/lib/tailwind-classes-guard.test.ts:12 · The ticket asks for "no class that generates nothing (with an allowlist)" and "no v4 `(--var)` syntax". `DEAD_CLASS` is a fixed list of names that were already removed, so it can't catch anything new, and it already misses a real dead class (`focus:ring-ring`, finding 2). I compiled every className token in the four directories with the repo config (postcss + tailwindcss, 2,584 tokens, a few seconds): after the hook classes, that is the only dashed utility left that generates nothing. The v4 branch only matches `bg|border|text|fill|stroke|ring`, so planted `w-(--sidebar)`, `shadow-(--s)` and `outline-(--o)` pass. Planted `stroke-border`, `fill-muted` and `border-border/50` (the chart.tsx keys this PR removed) pass too. · Fix: widen the v4 pattern to any utility (`(?<![\w-])[\w-]+-\(--[\w-]+\)`), and either compile the tokens in the test against `tailwind.config.ts` with a named allowlist (`note-block`, `ph-no-capture`, `grip-handle`, `trash-icon`, `chevron-toggle`, `trigger-icon`, `lesson-wrapper`, `notes-bar`, `quiz-rich-text-input`, `inline-content`, `group`, `peer`, …), or at minimum add `ring-ring|stroke-border|fill-muted|border-border` to the list and say in the PR that plan AC 539 #2 is still open, so ODY-527 isn't closed as covered.

   Fixed: the v4 rule now matches any utility, and the fixed list is replaced by a postcss + tailwindcss compile of every class-like token (about 4 s) with a named allowlist.

Nits:

- frontend/components/ui/chart.tsx:47 and :162 · The shadcn keys became fixed `slate-*` colours with `dark:` pairs. The plan's §1.3 used tokens (`stroke-[rgb(var(--border))]`, `fill-[rgb(var(--bg-muted))]`). These compile and follow ODY-527, but they won't follow a token retint.
- frontend/testing/lib/tailwind-classes-guard.test.ts:62 · The px rule misses `text-[length:11px]`. No such site exists today.
  Builder: fixed, the px rule now matches `text-[length:Npx]`.
- frontend/components/droplets/notes-summary.tsx:69 and :89 · `bg-[${highlight.color}]` is built at runtime and generates no CSS. This was already the case before this PR and is out of this ticket's sweep, but a compile-based guard (finding 3) would need it allowlisted or fixed.
- frontend/components/draft/overview-scan/status-circle.tsx:27 · twMerge drops `leading-none` from the base string because both branches set a text size (this predates the PR). The 12px glyph gets a 16px line box in the 15px circle. It's centred and not clipped, so it looks fine, but `leading-none` does nothing there.
- frontend/components/draft/review/criterion-circle.tsx:76 · The badge goes 10px → 12px in an 18px dot with a 2px border (14px inside). The glyph fits. Include it in the screenshot pass with the mini badge.
- Checked: all 254 `text-[Npx]` replacements match the ticket's mapping (7–12 → xs, 12.5/13 → meta, 14/15 → sm, 16 → base, 18 → lg, 20/22 → xl, 26 → 2xl, 32 → lesson-title, 40 → 4xl). I compiled every changed token before and after. The only declarations that change are `font-size`/`line-height`, the listed no-op fixes (`flex:none`, `align-items`, `justify-content:flex-start`, `font-weight:400`, `gap:1px`, the `text-md` → `text-base` size), the chart colours, `ring-brand/30`, the mini dot size (88b32b52), and the dropped `md:scale-x-100` transform (accepted in Review 2). twMerge drops no new size, leading or colour class in any `cn()` call in the changed files (checked before and after with the repo's `CUSTOM_FONT_SIZES` config). The `globals.css` tour sizes are rem. The purple and hex rules still scan only `components` and `app`, as before. `npx jest testing/lib` passes (96 suites).
- I accept the Review 1/2 answers (`ring-brand/30`, `-?translate-x-90`, the mini dot at `h-3.5 w-3.5`). There were no "won't fix" items.
- frontend/components/droplets/reports/bug/dialog.tsx:33 · The tooltip going 14 → 16px, and the comment rings now following brand instead of `--rc-accent`, still need to go on the PR's visible-changes list.

## Review after final

verdict: fix

Blocking:

1. frontend/testing/lib/tailwind-classes-guard.test.ts (`UTILITY_PREFIX`) · The dead-class check only compiles tokens whose prefix is on `UTILITY_PREFIX`, and that list leaves out real Tailwind utility prefixes. `align` is missing, so a planted `align-center` passes the guard. `table`, `ms`/`me`/`ps`/`pe`, `start`/`end`, `float`, `indent`, `skew`, `auto-cols`/`auto-rows`, `underline-offset` and `will-change` are also missing. · Fix: add `align|auto-cols|auto-rows|end|float|indent|inline|me|ms|pe|ps|skew|start|table|underline-offset|will-change` to `UTILITY_PREFIX`, re-run, and allowlist any real hook class it surfaces.

   Builder: fixed, the prefixes are added.

Nits:

- The `// Arbitrary hex colours…` comment is separated from `HEX_BASELINE` by the new constants. Move it back.
- Most `HOOK_CLASSES` entries can never match `CLASS_LIKE`, so the allowlist doesn't affect anything today.
- The px rule does not cover `text-[0.6rem]`-style values or inline `fontSize` numbers. No such site exists today.
- `V4_SYNTAX` misses the `bg-(color:--x)` form. No such site exists today.
- Earlier rounds: findings 1 and 2 accepted; finding 3 accepted apart from the prefix gap. No "won't fix" items.
- PR visible-changes list still needs the bug-dialog tooltip 14 → 16px, comment rings following brand, the dropped `md:scale-x-100`, and the 390px screenshot checks.
