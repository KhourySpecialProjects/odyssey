"use client";

import { LessonRenderer } from "./lesson-renderer";
import { LessonSidePanel } from "./side-panel/lesson-side-panel";
import { MentorSlotProvider } from "./side-panel/mentor-slot";
import { usePanelControls } from "./side-panel/use-panel-controls";
import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Droplet,
  Lesson,
  User,
  AuthorizedUser,
  Note,
  Highlight,
} from "@/types";
import { LessonNotesProvider } from "./note-taking/lesson-notes";
import { NoteTextLinks } from "./note-taking/note-text-links";
import { useNoteLinkStore } from "@/stores/note-link-store";
import { NewNoteButton } from "./note-taking/new-note-button";
import { HighlightModeControl } from "./highlight-mode-control";
import { cn } from "@/lib/utils";
import { notesPanelStartsOpen } from "@/lib/notes-panel-preference";
import { Loader2 } from "lucide-react";
import DropletFooter from "../footer";
import { useViewedLessonIds } from "@/stores/viewed-lessons-store";
import { LESSON_PANEL } from "@/lib/lesson-panel";
import { lessonGate } from "@/lib/lesson-gate";
import {
  useLessonPanelStore,
  useOwnedMentorKept,
  useOwnedPanel,
} from "@/stores/lesson-panel-store";

// NotesBar pulls in TipTap/ProseMirror for every note, so it's loaded on demand.
// The fallback is the app's small loading spinner (the "New note" button is in the toolbar).
const NotesBar = dynamic(
  () => import("./note-taking/notes-bar").then((mod) => mod.NotesBar),
  {
    ssr: false,
    loading: () => (
      // aria-live, not role="status": the footer counts [role="status"] as answered quizzes
      <div
        aria-live="polite"
        className="flex items-center justify-center py-12"
      >
        <Loader2 className="text-muted h-6 w-6 animate-spin" />
        <span className="sr-only">Loading notes</span>
      </div>
    ),
  },
);

// Mentor's panel pulls in Markdown and the chat client, so it loads when first opened
const MentorPanel = dynamic(
  () => import("./mentor/mentor-panel").then((mod) => mod.MentorPanel),
  { ssr: false },
);

interface DropletLessonWrapperProps {
  lesson: Lesson;
  droplet: Droplet;
  enrollmentId?: string;
  completedLessonIds: number[];
  user?: User | null;
  author: boolean;
  authUser: AuthorizedUser;
  userId: number;
  /** The page's verdict: Mentor is on for this droplet and this user */
  mentor: boolean;
  /** Fetched by the lesson page; the notes provider refetches after changes */
  initialNotes: Note[];
  initialHighlights: Highlight[];
}

export function DropletLessonWrapper({
  lesson,
  droplet,
  enrollmentId,
  completedLessonIds,
  user,
  author,
  authUser,
  userId,
  mentor,
  initialNotes,
  initialHighlights,
}: DropletLessonWrapperProps) {
  // Includes lessons whose save is still in flight, so the next lesson isn't
  // shown as locked (and its quiz gate skipped) while "Next" saves.
  const viewedLessonIds = useViewedLessonIds(enrollmentId, completedLessonIds);
  const panel = useOwnedPanel(lesson.id);
  const mentorKept = useOwnedMentorKept(lesson.id);
  const openedQuietly = useLessonPanelStore((s) => s.openedQuietly);
  const { setExpanded, onClose, onClosed, onPanelChange } = usePanelControls();
  // Claim the store for this lesson; leaving or changing lesson clears it
  useEffect(() => {
    const { claim, reset } = useLessonPanelStore.getState();
    claim(lesson.id);
    useNoteLinkStore.getState().setLit(null);
    return reset;
  }, [lesson.id]);

  // Closed by default when the lesson has no notes; the learner's saved choice wins (wide screens only).
  // Skipped when something else (a Mentor chat link) already opened a panel.
  const initialNoteCount = initialNotes.length;
  useEffect(() => {
    if (useLessonPanelStore.getState().panel !== null) return;
    // A phone's panel is a full-screen modal: never open it unasked
    const wide = window.matchMedia?.("(min-width: 640px)").matches;
    if (wide && enrollmentId && notesPanelStartsOpen(initialNoteCount))
      useLessonPanelStore.getState().openQuietly("notes");
    // Only on entering a lesson, not whenever the note count changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  const { gate } = lessonGate({
    lessonId: lesson.id,
    lessons: droplet.lessons,
    enrollmentId,
    completedLessonIds: viewedLessonIds,
    author,
    roles: user?.roles,
  });
  const available = mentor && gate === "open";
  const wasAvailable = useRef(false);
  // Passive effect with no run-once guard: the previous lesson's reset()
  // runs first and would otherwise wipe this lesson's availability.
  useEffect(() => {
    const { setMentorAvailable, closeMentor, mentorKept, panel } =
      useLessonPanelStore.getState();
    setMentorAvailable(available);
    // Losing availability mid-lesson would strand an open sheet without its button
    if (
      wasAvailable.current &&
      !available &&
      (mentorKept || panel === "mentor")
    )
      closeMentor();
    wasAvailable.current = available;
    return () => setMentorAvailable(false);
  }, [available]);

  // A link from Mentor chats (?mentorChat=<id>) opens the panel; MentorPanel loads the chat
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("mentorChat")) return;
    if (available) return useLessonPanelStore.getState().openMentor();
    // Mentor can't open here, so don't leave the link in the address bar
    params.delete("mentorChat");
    const rest = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname +
        (rest ? `?${rest}` : "") +
        window.location.hash,
    );
  }, [available]);

  return (
    <LessonNotesProvider
      userId={userId}
      lesson={lesson}
      enrollmentId={enrollmentId}
      initialNotes={initialNotes}
    >
      <div className="lesson-wrapper relative z-30 h-full w-full overflow-x-hidden">
        <NoteTextLinks />
        <div
          className={cn(
            "flex w-full flex-col px-40 pt-6 transition-[padding] duration-300",
            panel !== null && LESSON_PANEL.contentPad,
          )}
        >
          <LessonRenderer
            lesson={lesson}
            droplet={droplet}
            enrollmentId={enrollmentId}
            completedLessonIds={viewedLessonIds}
            user={user}
            author={author}
            authUser={authUser}
            initialHighlights={initialHighlights}
            setExpanded={setExpanded}
          />
          <DropletFooter
            droplet={droplet}
            enrollmentId={enrollmentId}
            currentLessonId={lesson.id}
            completedLessonIds={viewedLessonIds}
          />
        </div>
        <MentorSlotProvider>
          {mentorKept && (
            <MentorPanel
              dropletId={droplet.id}
              lesson={lesson}
              enrollmentId={enrollmentId}
            />
          )}
          {(enrollmentId || available) && (
            <LessonSidePanel
              panel={panel}
              onPanelChange={onPanelChange}
              onClose={onClose}
              onClosed={onClosed}
              hasNotes={!!enrollmentId}
              hasMentor={available}
              subtitle={`Reading: ${lesson.name}`}
              quiet={openedQuietly}
              toolbar={
                <>
                  <NewNoteButton />
                  {!author && <HighlightModeControl />}
                </>
              }
            >
              <NotesBar userId={userId} />
            </LessonSidePanel>
          )}
        </MentorSlotProvider>
      </div>
    </LessonNotesProvider>
  );
}
