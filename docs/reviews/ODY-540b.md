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
