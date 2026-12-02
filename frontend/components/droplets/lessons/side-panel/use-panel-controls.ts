import { useCallback, useRef } from "react";
import { writeNotesPanelChoice } from "@/lib/notes-panel-preference";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";

type Tab = "notes" | "mentor";

/** The shell's callbacks, shared by the lesson wrapper and the test harness. */
export function usePanelControls() {
  const setPanel = useLessonPanelStore((s) => s.setPanel);
  const selectTab = useLessonPanelStore((s) => s.selectTab);
  const closeMentor = useLessonPanelStore((s) => s.closeMentor);
  // Mentor's close is deferred: its view stays mounted until the panel has slid out
  const mentorClosing = useRef(false);

  // Every open or close here is the learner's choice, so it is remembered
  const setExpanded = useCallback(
    (open: boolean) => {
      writeNotesPanelChoice(open ? "open" : "closed");
      setPanel(open ? "notes" : null);
    },
    [setPanel],
  );
  // Closing Mentor ends its conversation (once closed); closing Notes is remembered
  const onClose = useCallback(
    (tab: Tab) => {
      mentorClosing.current = tab === "mentor";
      if (tab === "mentor") setPanel(null);
      else setExpanded(false);
    },
    [setPanel, setExpanded],
  );
  // Called when the shell has finished closing
  const onClosed = useCallback(() => {
    if (!mentorClosing.current) return;
    mentorClosing.current = false;
    closeMentor();
  }, [closeMentor]);

  return { setExpanded, onClose, onClosed, onPanelChange: selectTab };
}
