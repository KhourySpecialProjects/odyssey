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
