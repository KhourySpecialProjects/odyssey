"use client";

import {
  IconHelpCircle,
  IconNotebook,
  IconNotes,
  IconTrash,
} from "@tabler/icons-react";
import { Sparkles } from "lucide-react";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { LESSON_PANEL, LESSON_PANEL_ID } from "@/lib/lesson-panel";
import { cn } from "@/lib/utils";
import {
  useLessonPanelStore,
  type LessonPanel,
} from "@/stores/lesson-panel-store";

interface LessonSideToolsProps {
  /** The open tab, or null when the panel is closed */
  panel: LessonPanel;
  /** Notes opens or closes through the wrapper, which remembers the choice. */
  setExpanded: (expanded: boolean) => void;
  mentorAvailable: boolean;
  hasNotes: boolean;
  canHighlight: boolean;
}

/** Ask Mentor, Notes and Help in one floating column beside the lesson panel. */
export function LessonSideTools({
  panel,
  setExpanded,
  mentorAvailable,
  hasNotes,
  canHighlight,
}: LessonSideToolsProps) {
  const [mounted, setMounted] = useState(false);
  const openMentor = useLessonPanelStore((s) => s.openMentor);
  const requestClose = useLessonPanelStore((s) => s.requestCloseMentor);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !(mentorAvailable || hasNotes || canHighlight)) return null;

  const mentorOpen = panel === "mentor";
  const notesOpen = panel === "notes";
  const controls = (open: boolean) => (open ? LESSON_PANEL_ID : undefined);
  const notesLabel = notesOpen ? "Hide Notes Bar" : "View Notes Bar";

  return createPortal(
    <div
      className={cn(
        "fixed top-36 right-5 z-50 flex flex-col gap-2",
        panel !== null && `xs:top-44 md:top-36 ${LESSON_PANEL.toggleRight}`,
      )}
    >
      {mentorAvailable && (
        <Button
          id="ask-mentor-button"
          type="button"
          variant="outline"
          size="icon"
          title="Ask Mentor"
          aria-label="Ask Mentor"
          aria-pressed={mentorOpen}
          aria-controls={controls(mentorOpen)}
          className="relative"
          onClick={mentorOpen ? requestClose : openMentor}
        >
          <Sparkles className="text-mentor h-5 w-5" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="bg-mentor dark:bg-mentor-line absolute -top-2 -right-2 rounded-full px-1.5 text-xs leading-4 font-bold text-white"
          >
            New
          </span>
        </Button>
      )}
      {hasNotes && (
        <Button
          id="notes-panel-button"
          type="button"
          variant="outline"
          size="icon"
          title={notesLabel}
          aria-label={notesLabel}
          aria-pressed={notesOpen}
          aria-controls={controls(notesOpen)}
          onClick={() => setExpanded(!notesOpen)}
        >
          <IconNotes className="h-5 w-5" aria-hidden="true" />
        </Button>
      )}
      {canHighlight && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="Highlighting help"
              aria-label="Highlighting help"
            >
              <IconHelpCircle className="h-5 w-5" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent side="left" align="start" className="w-64 text-sm">
            <p className="font-medium">Highlighting Instructions:</p>
            <ul className="mt-2 list-disc pl-4">
              <li>Select any text to see highlight options.</li>
              <li>Pick a color to highlight the selected text.</li>
              <li>
                Press the <IconNotebook className="inline-block h-4 w-4" /> icon
                to add a note to selected text.
              </li>
              <li>
                Press the <IconTrash className="inline-block h-4 w-4" /> icon to
                delete an existing highlight.
              </li>
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>,
    document.body,
  );
}
