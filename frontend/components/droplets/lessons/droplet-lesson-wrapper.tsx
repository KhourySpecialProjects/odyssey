"use client";

import { LessonRenderer } from "./lesson-renderer";
import { useState, useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Droplet,
  Lesson,
  User,
  AuthorizedUser,
  Note,
  Highlight,
} from "@/types";
import { getNotesByAuthorizedUserAndLesson } from "@/lib/requests/notes";
import { cn } from "@/lib/utils";
import { IconPlus, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#d0d5dd] bg-white text-[#344054] opacity-50 shadow-[0px_1px_2px_0px_rgba(16,24,40,0.05)]"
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
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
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
  /** Fetched by the lesson page; refetched here only after a note is created */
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
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  const panel = useOwnedPanel(lesson.id);
  const mentorKept = useOwnedMentorKept(lesson.id);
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
  // NotesBar isn't mounted until the panel is first opened, then stays mounted
  // so its state (drag position, open editors) survives collapsing
  const [notesBarOpened, setNotesBarOpened] = useState(false);
  if (expanded && !notesBarOpened) {
    setNotesBarOpened(true);
  }

  // The panel stays mounted (so NotesBar keeps its state), so closing it needs
  // its own phase: "closing" plays the slide-out, then it goes "closed".
  const [closing, setClosing] = useState(false);
  const wasExpanded = useRef(false);
  useEffect(() => {
    if (expanded) {
      setClosing(false);
    } else if (wasExpanded.current) {
      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      setClosing(!reduced);
    }
    wasExpanded.current = expanded;
  }, [expanded]);
  // animationend is the normal exit; the timer covers it never firing
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(
      () => setClosing(false),
      LESSON_PANEL.closeFallbackMs,
    );
    return () => clearTimeout(timer);
  }, [closing]);
  const panelState = expanded ? "open" : closing ? "closing" : "closed";

  const fetchNotes = useCallback(async () => {
    const fetchedNotes = await getNotesByAuthorizedUserAndLesson(
      userId,
      lesson.slug,
    );
    setNotes(fetchedNotes);
  }, [userId, lesson.slug]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Mentor's dialog handles its own Escape
      if (
        e.key === "Escape" &&
        useLessonPanelStore.getState().panel === "notes"
      ) {
        setExpanded(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [setExpanded]);

  // Claim the store for this lesson; leaving or changing lesson clears it
  useEffect(() => {
    const { claim, reset } = useLessonPanelStore.getState();
    claim(lesson.id);
    return reset;
  }, [lesson.id]);

  // Closed by default when the lesson has no notes; the learner's saved choice wins.
  // Skipped when something else (a Mentor chat link) already opened a panel.
  const initialNoteCount = initialNotes.length;
  useEffect(() => {
    if (useLessonPanelStore.getState().panel !== null) return;
    if (notesPanelStartsOpen(initialNoteCount))
      useLessonPanelStore.getState().setPanel("notes");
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
    <>
      <div className="lesson-wrapper relative z-30 h-full w-full overflow-x-hidden">
        <div
          className={cn(
            "flex w-full flex-col px-40 pt-6 transition-[padding] duration-300",
            expanded && LESSON_PANEL.notesContentPad,
            panel === "mentor" && LESSON_PANEL.mentorContentPad,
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
            onUpdate={fetchNotes}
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
            userId={userId}
            onNoteSaved={fetchNotes}
          />
        )}
        {enrollmentId && (
          <>
            <div
              data-testid="notes-panel"
              data-state={panelState}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget && panelState === "closing")
                  setClosing(false);
              }}
              className={cn(
                "bg-surface fixed top-[107px] right-0 border",
                LESSON_PANEL.width,
                "sliding-notes-bar z-40 overflow-y-auto",
                "h-[calc(100vh-107px)]",
                panelState === "closed" ? "invisible" : "visible",
                panelState === "closing" && "pointer-events-none",
              )}
            >
              <div className="flex items-center justify-end border-b p-4">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close notes"
                  onClick={() => setExpanded(false)}
                >
                  <IconX className="h-5 w-5" />
                </Button>
              </div>
              <div>
                {notesBarOpened && (
                  <NotesBar
                    userId={userId}
                    lesson={lesson}
                    enrollmentId={enrollmentId}
                    initNotes={notes}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
