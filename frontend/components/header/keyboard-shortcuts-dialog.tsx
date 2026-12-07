"use client";

import { Fragment, type RefObject } from "react";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";

/** Each row lists one or more key combinations, any of which works. */
const SHORTCUTS: { combos: string[][]; action: string }[] = [
  {
    combos: [
      ["⌘", "K"],
      ["Ctrl", "K"],
    ],
    action: "Open search",
  },
  { combos: [["/"]], action: "Open search while you're not typing" },
  { combos: [["Esc"]], action: "Close a dialog, menu or panel" },
  {
    combos: [["Tab"]],
    action: "In a lesson, after selecting text: reach the highlight buttons",
  },
];

function Key({ children }: { children: string }) {
  return (
    <kbd className="border-strong bg-subtle text-meta text-fg rounded-md border px-1.5 py-0.5 font-sans">
      {children}
    </kbd>
  );
}

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Keyboard shortcuts"
      returnFocusRef={returnFocusRef}
    >
      <dl className="divide-y">
        {SHORTCUTS.map(({ combos, action }) => (
          <div
            key={action}
            className="flex items-center justify-between gap-4 py-2.5"
          >
            <dt className="text-ui text-fg">{action}</dt>
            <dd className="text-meta text-muted flex shrink-0 items-center gap-1">
              {combos.map((combo, i) => (
                <Fragment key={combo.join("+")}>
                  {i > 0 && <span className="px-1">or</span>}
                  {combo.map((key) => (
                    <Key key={key}>{key}</Key>
                  ))}
                </Fragment>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </ResponsiveDialog>
  );
}
