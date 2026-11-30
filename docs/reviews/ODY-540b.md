## Review 1

verdict: fix

Blocking:

1. frontend/tests/components/ui/dialog.test.tsx:546 (new "keeps the dialog open when a toast is clicked" test) · The test passes even without the toast guard. `<Dialog open>` is controlled and has no `onOpenChange`, so Radix's dismiss can never close it. `getByRole("dialog")` will always find it, which means Task 16's main Jest check proves nothing. · Fix: pass `onOpenChange={onOpenChange}` (a `jest.fn()`) and assert `expect(onOpenChange).not.toHaveBeenCalled()` after the pointerDown/click. A stateful harness with `useState(true)` also works. Optionally add a control step: click a non-toast element outside the dialog and assert it does dismiss.
2. frontend/components/ui/responsive-dialog.tsx:307 · On phones the bottom sheet slides in diagonally from the left instead of straight up. `DialogContent`'s base classes keep `data-[state=open]:slide-in-from-left-1/2` and `zoom-in-95` (and `slide-out-to-left-1/2` / `zoom-out-95` on close). So `--tw-enter-translate-x: -50%` still applies while `max-md:translate-x-0` puts the sheet at x=0. `max-md:slide-in-from-bottom` only overrides the y variable. · Fix: add `max-md:data-[state=open]:slide-in-from-left-0 max-md:data-[state=closed]:slide-out-to-left-0` (and `max-md:data-[state=open]:zoom-in-100 max-md:data-[state=closed]:zoom-out-100`, or the equivalent reset) next to the existing `max-md:` slide classes.

Nits:

- frontend/tests/components/ui/confirm-dialog.test.tsx · The plan's AC says "Esc and Cancel never call onConfirm", but only Esc is tested. Add a Cancel-click case.
- frontend/tests/components/ui/confirm-dialog.test.tsx:521 · `toContain("bg-red-500")` ties the test to today's Button styling and will break when 538 changes destructive to `bg-danger-fill`. Compare against `buttonVariants({ variant: "destructive" })` classes instead.
- frontend/components/ui/confirm-dialog.tsx:113 · The "Working…" label replaces `confirmLabel` and has no spinner. The 538 Button contract keeps the label and adds a `Loader2`. Consider keeping the label with `aria-busy` plus a spinner, or making the pending text a prop.
- frontend/components/ui/confirm-dialog.tsx:43 · Importing `useReturnFocus` from `responsive-dialog.tsx` couples the two components. Move the hook to `dialog.tsx` (next to `keepOpenOnToast`) or to `hooks/`.
- frontend/components/ui/alert-dialog.tsx:36 · Plan §5 says `AlertDialogContent` composes the toast guard. It doesn't, but Radix AlertDialog already blocks outside dismissal, so the behaviour holds. An acceptable deviation; worth a one-line comment.
- frontend/components/ui/dialog.tsx:194 / sheet.tsx:398 · The close button's focus outline relies on `focus:outline-none` supplying the `solid` style. Adding `focus-visible:outline` would make the 2px focus-colour outline explicit.
- frontend/tests/components/ui/responsive-dialog.test.tsx:641 · `returnFocusRef` wins over the opener even when the opener is still connected, so `removeOpener` doesn't change the result. The test passes but doesn't exercise the "opener re-rendered away" path specifically.

### Builder answers (round 1)

1. Fixed: the toast test now passes `onOpenChange`, asserts it is not called after clicking the toast, and has a control pointer-down on `body` that does dismiss. Confirmed it fails with the guard disabled.
2. Fixed: added `max-md:` resets for `slide-in-from-left`, `slide-out-to-left` and `zoom-in/out` on the bottom sheet.

Nits taken: Cancel-click test, destructive test compares with `buttonVariants`, explicit `focus-visible:outline`, comment on `AlertDialogContent`. Left: "Working…" label, hook location.

## Review 2

verdict: ship

Blocking: none

Nits:

- frontend/components/ui/confirm-dialog.tsx:85 · Round 1 nit, still open and not blocking. While `onConfirm` is pending, the button text changes from `confirmLabel` to "Working…" and there is no spinner. That is unlike the 538 Button `loading` contract, which keeps the label and adds a `Loader2`.
- frontend/components/ui/confirm-dialog.tsx:15 · Round 1 nit, still open and not blocking. `useReturnFocus` is still imported from `responsive-dialog.tsx`, so ConfirmDialog depends on ResponsiveDialog's module. It would sit better in `dialog.tsx` or `hooks/`.
- frontend/components/ui/responsive-dialog.tsx:80 · `size="lg"` only widens the dialog from the `lg:` breakpoint (1024px) up, so between 768 and 1023px `lg` and `md` look the same. Plan §5 sets `lg` to 560px wherever the dialog is centred, which suggests `md:w-[min(560px,100vw-32px)]`.
- frontend/components/ui/sheet.tsx:433 · `SheetContent` now has the toast guard, but no test checks it. Only the Dialog path is tested in `dialog.test.tsx`.
- frontend/tests/components/ui/confirm-dialog.test.tsx:563 · The reject test can find "Delete" and see it enabled before the pending state ever renders. It proves the dialog stays open but not that it went through loading. Waiting for the "Working…" button first would check both.
- frontend/tests/components/ui/responsive-dialog.test.tsx:697 · Round 1 nit, still open. `returnFocusRef` wins even when the opener is still connected, so `removeOpener` doesn't change the outcome. The test never isolates the "opener re-rendered away" case.
- frontend/components/ui/confirm-dialog.tsx:69 · `{description && …}` with a `ReactNode` would print a literal `0` if someone passes `0`. Use `description != null` instead.

## Final review

verdict: fix

Blocking:

1. frontend/components/ui/dialog.tsx:58 (also dialog.tsx:34, sheet.tsx:25, sheet.tsx:35, alert-dialog.tsx:21, alert-dialog.tsx:40) · `motion-reduce:animate-none` does nothing. It compiles to `@media (prefers-reduced-motion: reduce) { .motion-reduce\:animate-none { animation: none } }`, with specificity 0,1,0. That loses to `.data-\[state\=open\]\:animate-in[data-state="open"] { animation-name: enter }` and the matching `animate-out` rule, which are 0,2,0. I compiled the project's Tailwind config for these files and checked in Chromium with `reducedMotion: 'reduce'`: an element with `data-state=open` and the shipped classes still computes `animation-name: enter`. So with reduced motion on, ResponsiveDialog still slides in from the bottom, and every Dialog, Sheet and AlertDialog still zooms, slides and fades. This breaks the plan AC "`prefers-reduced-motion` turns off its slide" and the Task 16 item `motion-reduce:animate-none`. No test covers it. · Fix: in all six class strings, replace `motion-reduce:animate-none` with `motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none`. Checked the same way, this computes `animation-name: none`. Add a test that asserts these classes on the open ResponsiveDialog content, so jsdom catches a regression to the bare form.

   Fixed: used the matching-specificity `motion-reduce:data-[state=…]:animate-none` variants in dialog, sheet and alert-dialog, with a Tailwind-compile test (`overlay-reduced-motion.test.ts`) that the reduce rule comes later and sets `animation: none`.

Earlier answers: there were no "won't fix" items on blocking findings. Round 1's two blocking findings are fixed. I disabled the toast guard and the toast test failed. I turned `useReturnFocus` into a no-op and both focus-return tests failed. The bottom sheet's `max-md:` slide-in-from-left-0 and zoom-in/out-100 resets compile and override the base desktop translate and scale. The builder kept the "Working…" label and the hook's location as nits; I accept both as nits.

Nits:

- frontend/components/ui/responsive-dialog.tsx:69 · `size="lg"` only takes effect from the `lg:` breakpoint (1024px). Between 768 and 1023px, `lg` looks the same as `md`. Plan §5 asks for 560px wherever the dialog is centred, so use `md:w-[min(560px,100vw-32px)]`.
- frontend/tests/components/ui/responsive-dialog.test.tsx:46 · The bottom-sheet test checks only `max-md:bottom-0` and `rounded-t-2xl`. If the round 1 diagonal-slide resets (`max-md:data-[state=open]:slide-in-from-left-0`, `zoom-in-100`) were removed, it would still pass.
- frontend/tests/components/ui/responsive-dialog.test.tsx · The `returnFocusRef` test can't tell "opener removed" apart from "ref always wins", because the ref wins even when the opener is still connected. This is still open from rounds 1 and 2.
- frontend/tests/components/ui/confirm-dialog.test.tsx · ConfirmDialog accepts `returnFocusRef` and uses `useReturnFocus`, but no ConfirmDialog test checks that focus goes back to the opener after Cancel or Esc.
- frontend/tests/components/ui/confirm-dialog.test.tsx · The reject test can find an enabled "Delete" before the pending state renders. Wait for "Working…" first, as the resolve test does. Still open from round 2.
- frontend/components/ui/sheet.tsx:70 · No test covers `SheetContent`'s toast guard. Still open from round 2.
- frontend/components/ui/confirm-dialog.tsx:85 · While pending, "Working…" replaces `confirmLabel` and there is no spinner. The 538 Button `loading` contract keeps the label and adds a `Loader2`. Still open.
- frontend/components/ui/confirm-dialog.tsx:15 · `useReturnFocus` is imported from `responsive-dialog.tsx`. It would sit better in `dialog.tsx` or `hooks/`. Still open.
- frontend/components/ui/confirm-dialog.tsx:69 and responsive-dialog.tsx:79 · `{description && …}` prints a literal `0` when `description` is `0`. Use `description != null`.

Acceptance criteria for 540b:

- Trap focus, close on Esc, return focus to the opener or `returnFocusRef`: met.
- Toast visible, clickable and announced, and clicking it doesn't close the dialog: met. The guard test fails when the guard is removed. `pointer-events-auto` lands on Sonner's `[data-sonner-toaster]` `<ol>`.
- ConfirmDialog: Cancel focused, Esc and Cancel never call `onConfirm`, async loading closes on resolve and stays open on reject, destructive uses `buttonVariants`: met.
- Below 768px a bottom sheet with a handle, centred from 768px up: met.
- Reduced motion turns off the slide: not met (Blocking 1).
- Exactly one built-in close and `closeClassName` kept (ODY-917): met. `dialog-close-guard` is green.
- No `tailwind.config.ts`, `globals.css` or `@theme` edits: met.

`npx jest tests/components/ui testing/lib tests/components/draft/lesson-renderer.test.tsx` on `origin/claude/ody-540-dialogs`: 152 suites, 3050 tests passed.

## Review 3

verdict: ship

Blocking: none

Nits:

- frontend/tests/components/ui/overlay-reduced-motion.test.ts:5-13 · The test compiles all four files into one stylesheet. If any one file still has the new `motion-reduce:data-[state=…]:animate-none` classes, the rules exist and the test passes. So it would not catch `sheet.tsx` or `alert-dialog.tsx` dropping them, as long as the bare form doesn't come back. Asserting the two classes per file (or on the rendered content of each primitive) would close that gap.
- frontend/tests/components/ui/responsive-dialog.test.tsx:877 · The `returnFocusRef` test still can't tell "opener removed" apart from "ref always wins". `useReturnFocus` tries the ref first even when the opener is still connected. This has been open since round 1.
- frontend/components/ui/sheet.tsx:487 · No test covers the toast guard on `SheetContent`. Only the Dialog path is tested. This has been open since round 2.
- frontend/components/ui/confirm-dialog.tsx:204 · While pending, "Working…" replaces `confirmLabel` and there is no spinner. That differs from the 538 Button `loading` contract. The builder kept this as a nit; I accept that.
- frontend/components/ui/confirm-dialog.tsx:15 · `useReturnFocus` is still imported from `responsive-dialog.tsx`. It would sit better in `dialog.tsx` or `hooks/`. The builder kept this as a nit; I accept that.
