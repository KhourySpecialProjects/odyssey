"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { IconNotebook } from "@tabler/icons-react";
import { Sparkles, X } from "lucide-react";
import { LESSON_PANEL } from "@/lib/lesson-panel";
import { useFooterClearance } from "@/hooks/use-footer-clearance";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Tabs } from "@/components/ui/tabs";
import type { LessonPanel } from "@/stores/lesson-panel-store";
import { useLessonNotes } from "../note-taking/lesson-notes";
import { useMentorSlot } from "./mentor-slot";

type Tab = Exclude<LessonPanel, null>;

type Props = {
  /** The open tab, or null when closed */
  panel: LessonPanel;
  onPanelChange: (tab: Tab) => void;
  /** Called when the student closes the panel (Esc, Close) from this tab */
  onClose: (tab: Tab) => void;
  hasNotes: boolean;
  hasMentor: boolean;
  subtitle: string;
  /** The Notes tab's row under the header */
  toolbar?: ReactNode;
  /** Opened by restoring the saved choice: leave focus where it is */
  quiet?: boolean;
  /** The Notes tab's body */
  children: ReactNode;
};

const TAB = {
  notes: {
    title: "Notes",
    closeLabel: "Close notes",
    returnFocusId: "notes-panel-button",
  },
  mentor: {
    title: "Mentor",
    closeLabel: "Close Mentor",
    returnFocusId: "ask-mentor-button",
  },
} as const;

const NOTES_FOCUS = "[data-new-note-button]";
const BODY = "flex min-h-0 flex-1 flex-col";

// Pending deletes don't count; only this label re-renders on note changes
function NotesTabLabel() {
  const { notes, pendingIds } = useLessonNotes();
  return <>Notes ({notes.length - pendingIds.length})</>;
}

/** Notes and Mentor tabs in one panel: a modal below sm, from sm up a non-modal panel that stops at the footer. */
export function LessonSidePanel(p: Props) {
  const wide = useMediaQuery("(min-width: 640px)");
  const { setElement, bridge } = useMentorSlot();
  const content = useRef<HTMLDivElement | null>(null);
  const [element, setContent] = useState<HTMLDivElement | null>(null);
  const setContentRef = useCallback((el: HTMLDivElement | null) => {
    content.current = el;
    setContent(el);
  }, []);
  const closeButton = useRef<HTMLButtonElement>(null);
  // Only a student close returns focus to the column button, not a tab switch
  const studentClosed = useRef(false);
  const [wrapper] = useState(() =>
    typeof document === "undefined"
      ? null
      : document.querySelector<HTMLElement>(".lesson-wrapper"),
  );
  useFooterClearance(element, wide);

  // Keep the last tab on screen while the panel slides out
  const last = useRef<Tab>(p.hasNotes ? "notes" : "mentor");
  const open =
    p.panel !== null && (p.panel === "notes" ? p.hasNotes : p.hasMentor);
  if (p.panel) last.current = p.panel;
  const tab = last.current;

  useEffect(() => {
    const b = bridge.current;
    b.focusClose = () => closeButton.current?.focus();
    return () => {
      b.focusClose = null;
      b.pending = false;
    };
  }, [bridge]);

  const notesBody = (
    <>
      {p.toolbar && (
        <div className="flex items-center gap-2 border-b px-4 py-2">
          {p.toolbar}
        </div>
      )}
      <div className="flex-1 overflow-y-auto">{p.children}</div>
    </>
  );
  const mentorBody = <div ref={setElement} className={BODY} />;
  const both = p.hasNotes && p.hasMentor;
  const mentor = tab === "mentor";

  return (
    <Dialog.Root
      open={open}
      modal={!wide}
      onOpenChange={(next) => {
        if (next) return;
        studentClosed.current = true;
        p.onClose(tab);
      }}
    >
      <Dialog.Portal container={wide ? wrapper : undefined}>
        <Dialog.Content
          ref={setContentRef}
          data-testid="notes-panel"
          className={`${LESSON_PANEL.sheet} sliding-notes-bar bg-surface text-fg ph-no-capture flex flex-col border-l`}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (mentor) {
              // The view may not be mounted yet: it picks this up when it is
              if (bridge.current.focusView) bridge.current.focusView();
              else bridge.current.pending = true;
              return;
            }
            if (p.quiet && wide) return;
            (
              content.current?.querySelector<HTMLElement>(NOTES_FOCUS) ??
              closeButton.current
            )?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            bridge.current.pending = false;
            if (!studentClosed.current) return;
            studentClosed.current = false;
            document.getElementById(TAB[tab].returnFocusId)?.focus();
          }}
          // Mentor's portalled view is in the panel's DOM but not its React tree
          onInteractOutside={(e) => {
            if (wide || content.current?.contains(e.target as Node))
              e.preventDefault();
          }}
          // Non-modal Radix hears Esc anywhere: only act when focus is in the panel
          onEscapeKeyDown={(e) => {
            if (wide && !content.current?.contains(document.activeElement)) {
              e.preventDefault();
            }
          }}
        >
          <header className="flex items-center gap-3 border-b p-4">
            {mentor ? (
              <span className="border-mentor-line bg-mentor-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
                <Sparkles className="text-mentor h-4 w-4" aria-hidden="true" />
              </span>
            ) : (
              <span className="bg-subtle flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
                <IconNotebook className="text-fg h-4 w-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Dialog.Title className="text-fg text-base font-bold">
                  {TAB[tab].title}
                </Dialog.Title>
                {mentor && (
                  <span
                    aria-hidden="true"
                    className="bg-mentor dark:bg-mentor-line rounded-full px-1.5 text-xs leading-4 font-bold text-white"
                  >
                    New
                  </span>
                )}
              </div>
              <Dialog.Description className="text-muted truncate text-xs">
                {p.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close
              ref={closeButton}
              aria-label={TAB[tab].closeLabel}
              className="text-muted hover:text-fg rounded p-1"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </header>
          {both ? (
            <Tabs
              aria-label="Lesson panel"
              value={tab}
              onValueChange={(v) => p.onPanelChange(v as Tab)}
              className={`${BODY} [&>[role=tablist]]:px-4`}
              contentClassName={BODY}
              items={[
                {
                  value: "notes",
                  label: <NotesTabLabel />,
                  content: notesBody,
                },
                { value: "mentor", label: "Mentor", content: mentorBody },
              ]}
            />
          ) : p.hasMentor ? (
            mentorBody
          ) : (
            notesBody
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
