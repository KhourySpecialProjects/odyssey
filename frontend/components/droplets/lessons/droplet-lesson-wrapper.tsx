"use client";

import { LessonRenderer } from "./lesson-renderer";
import { LessonSidePanel } from "./side-panel/lesson-side-panel";
import { useCallback, useEffect, useRef } from "react";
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
import { cn } from "@/lib/utils";
import { IconNotebook, IconPlus } from "@tabler/icons-react";
import {
  notesPanelStartsOpen,
  writeNotesPanelChoice,
} from "@/lib/notes-panel-preference";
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
// The fallback matches its header row (title + "+" button, inactive until the
// panel loads) with the app's small loading spinner below.
const NotesBar = dynamic(
  () => import("./note-taking/notes-bar").then((mod) => mod.NotesBar),
  {
    ssr: false,
    loading: () => (
      <div>
        <div className="mt-5 mb-10 flex items-center justify-between px-8 pl-12">
          <h1 className="text-2xl font-extrabold">My Notes</h1>
          <span
            aria-hidden="true"
            className="bg-surface text-fg inline-flex h-10 w-10 items-center justify-center rounded-full border opacity-50"
          >
            <IconPlus className="h-4 w-4" />
          </span>
        </div>
        {/* Only the spinner is the live region, so screen readers announce
            "Loading notes" rather than the heading as well. aria-live, not
            role="status": the footer counts [role="status"] as answered quizzes */}
        <div
          aria-live="polite"
          className="flex items-center justify-center py-12"
        >
          <Loader2 className="text-muted h-6 w-6 animate-spin" />
          <span className="sr-only">Loading notes</span>
        </div>
      </div>
    ),
  },
);

// The sheet pulls in Radix Dialog and Markdown, so it loads when first opened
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
  const setPanel = useLessonPanelStore((s) => s.setPanel);
  const expanded = panel === "notes";
  // Every open or close here is the learner's choice, so it is remembered
  const setExpanded = useCallback(
    (open: boolean) => {
      writeNotesPanelChoice(open ? "open" : "closed");
      setPanel(open ? "notes" : null);
    },
    [setPanel],
  );
  // Claim the store for this lesson; leaving or changing lesson clears it
  useEffect(() => {
    const { claim, reset } = useLessonPanelStore.getState();
    claim(lesson.id);
    return reset;
  }, [lesson.id]);

  // Closed by default when the lesson has no notes; the learner's saved choice wins (wide screens only).
  // Skipped when something else (a Mentor chat link) already opened a panel.
  const initialNoteCount = initialNotes.length;
  useEffect(() => {
    if (useLessonPanelStore.getState().panel !== null) return;
    // A phone's panel is a full-screen modal: never open it unasked
    const wide = window.matchMedia?.("(min-width: 640px)").matches;
    if (wide && notesPanelStartsOpen(initialNoteCount))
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
            expanded={expanded}
            setExpanded={setExpanded}
          />
          <DropletFooter
            droplet={droplet}
            enrollmentId={enrollmentId}
            currentLessonId={lesson.id}
            completedLessonIds={viewedLessonIds}
          />
        </div>
        {mentorKept && (
          <MentorPanel
            dropletId={droplet.id}
            lesson={lesson}
            enrollmentId={enrollmentId}
          />
        )}
        {enrollmentId && (
          <LessonSidePanel
            open={expanded}
            onOpenChange={setExpanded}
            icon={<IconNotebook className="text-fg h-4 w-4" aria-hidden />}
            title="Notes"
            subtitle={`Reading: ${lesson.name}`}
            closeLabel="Close notes"
            quiet={openedQuietly}
            focusSelector='[aria-label="Create a note"]'
            returnFocusId="notes-panel-button"
          >
            <NotesBar userId={userId} lesson={lesson} />
          </LessonSidePanel>
        )}
      </div>
    </LessonNotesProvider>
  );
}
