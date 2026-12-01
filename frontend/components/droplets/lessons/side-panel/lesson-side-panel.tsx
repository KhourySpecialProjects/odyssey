"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { LESSON_PANEL } from "@/lib/lesson-panel";
import { useFooterClearance } from "@/hooks/use-footer-clearance";
import { useMediaQuery } from "@/hooks/use-media-query";

type Props = {
  open: boolean;
  /** Called with false when the student closes it (Esc, Close) */
  onOpenChange: (open: boolean) => void;
  icon: ReactNode;
  title: string;
  subtitle: string;
  closeLabel: string;
  /** Row under the header, for the tab's own controls */
  toolbar?: ReactNode;
  /** Opened by restoring the saved choice: leave focus where it is */
  quiet?: boolean;
  /** Focused on a loud open, when it is in the panel; else the Close button */
  focusSelector?: string;
  /** Where focus goes after the student closes it */
  returnFocusId: string;
  children: ReactNode;
};

/** Full-screen modal below sm; from sm up a non-modal panel that stops at the footer. */
export function LessonSidePanel(p: Props) {
  const wide = useMediaQuery("(min-width: 640px)");
  const content = useRef<HTMLDivElement | null>(null);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const setContent = useCallback((el: HTMLDivElement | null) => {
    content.current = el;
    setElement(el);
  }, []);
  const closeButton = useRef<HTMLButtonElement>(null);
  // Only a student close returns focus to the toggle, not a swap to another panel
  const studentClosed = useRef(false);
  const [wrapper] = useState(() =>
    typeof document === "undefined"
      ? null
      : document.querySelector<HTMLElement>(".lesson-wrapper"),
  );
  useFooterClearance(element, wide);

  return (
    <Dialog.Root
      open={p.open}
      modal={!wide}
      onOpenChange={(open) => {
        if (open) return;
        studentClosed.current = true;
        p.onOpenChange(false);
      }}
    >
      <Dialog.Portal container={wide ? wrapper : undefined}>
        <Dialog.Content
          ref={setContent}
          data-testid="notes-panel"
          className={`${LESSON_PANEL.sheet} sliding-notes-bar bg-surface text-fg ph-no-capture flex flex-col border-l`}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (p.quiet && wide) return;
            const target = p.focusSelector
              ? content.current?.querySelector<HTMLElement>(p.focusSelector)
              : null;
            (target ?? closeButton.current)?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (!studentClosed.current) return;
            studentClosed.current = false;
            document.getElementById(p.returnFocusId)?.focus();
          }}
          onInteractOutside={(e) => {
            if (wide) e.preventDefault();
          }}
          // Non-modal Radix hears Esc anywhere: only act when focus is in the panel
          onEscapeKeyDown={(e) => {
            if (wide && !content.current?.contains(document.activeElement)) {
              e.preventDefault();
            }
          }}
        >
          <header className="flex items-center gap-3 border-b p-4">
            <span className="bg-subtle flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
              {p.icon}
            </span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-fg text-base font-bold">
                {p.title}
              </Dialog.Title>
              <Dialog.Description className="text-muted truncate text-xs">
                {p.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close
              ref={closeButton}
              aria-label={p.closeLabel}
              className="text-muted hover:text-fg rounded p-1"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </header>
          {p.toolbar && (
            <div className="flex items-center gap-2 border-b px-4 py-2">
              {p.toolbar}
            </div>
          )}
          <div className="flex-1 overflow-y-auto">{p.children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
