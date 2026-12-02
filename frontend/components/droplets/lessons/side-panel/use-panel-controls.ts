import { useCallback } from "react";
import { writeNotesPanelChoice } from "@/lib/notes-panel-preference";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";

type Tab = "notes" | "mentor";

/** The shell's callbacks, shared by the lesson wrapper and the test harness. */
export function usePanelControls() {
  const setPanel = useLessonPanelStore((s) => s.setPanel);
  const selectTab = useLessonPanelStore((s) => s.selectTab);
  const requestCloseMentor = useLessonPanelStore((s) => s.requestCloseMentor);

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
      if (tab === "mentor") requestCloseMentor();
      else setExpanded(false);
    },
    [requestCloseMentor, setExpanded],
  );
  // Called when the shell has finished closing
  const onClosed = useCallback(() => {
    // Mentor's view stays mounted until here, so it never slides out empty
    const { mentorClosing, closeMentor } = useLessonPanelStore.getState();
    if (mentorClosing) closeMentor();
  }, []);

  return { setExpanded, onClose, onClosed, onPanelChange: selectTab };
}
