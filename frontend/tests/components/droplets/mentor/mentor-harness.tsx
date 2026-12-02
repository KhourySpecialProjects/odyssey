import {
  MentorSlotProvider,
  useMentorSlot,
} from "@/components/droplets/lessons/side-panel/mentor-slot";
import { LessonSidePanel } from "@/components/droplets/lessons/side-panel/lesson-side-panel";
import { usePanelControls } from "@/components/droplets/lessons/side-panel/use-panel-controls";
import { MentorPanel } from "@/components/droplets/lessons/mentor/mentor-panel";
import { useOwnedMentorKept, useOwnedPanel } from "@/stores/lesson-panel-store";
import type { Lesson } from "@/types";

function Shell({
  lesson,
  hasNotes,
  hasMentor,
}: {
  lesson: Lesson;
  hasNotes: boolean;
  hasMentor: boolean;
}) {
  const panel = useOwnedPanel(lesson.id);
  const { onClose, onClosed, onPanelChange } = usePanelControls();
  // Reads the slot so the harness re-renders with the real wrapper's provider
  useMentorSlot();
  return (
    <LessonSidePanel
      panel={panel}
      onClose={onClose}
      onClosed={onClosed}
      onPanelChange={onPanelChange}
      hasNotes={hasNotes}
      hasMentor={hasMentor}
      subtitle={`Reading: ${lesson.name}`}
    >
      <p>Notes body</p>
    </LessonSidePanel>
  );
}

/** Mentor as the lesson wrapper mounts it (same gate and callbacks): the panel and the shell share a slot. */
export function MentorHarness({
  lesson,
  enrollmentId,
  hasNotes = true,
  hasMentor = true,
}: {
  lesson: Lesson;
  enrollmentId?: string;
  hasNotes?: boolean;
  hasMentor?: boolean;
}) {
  const kept = useOwnedMentorKept(lesson.id);
  return (
    <MentorSlotProvider>
      {kept && (
        <MentorPanel
          dropletId={3}
          lesson={lesson}
          enrollmentId={enrollmentId}
        />
      )}
      <Shell lesson={lesson} hasNotes={hasNotes} hasMentor={hasMentor} />
    </MentorSlotProvider>
  );
}
