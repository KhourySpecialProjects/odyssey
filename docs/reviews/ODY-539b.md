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
