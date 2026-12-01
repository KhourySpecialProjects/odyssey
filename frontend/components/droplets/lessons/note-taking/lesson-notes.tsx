"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { Highlight, Lesson, Note } from "@/types";
import {
  createNote,
  deleteNote,
  getNotesByAuthorizedUserAndLesson,
} from "@/lib/requests/notes";

/** How long a deleted note can be brought back before the delete is final */
export const UNDO_WINDOW_MS = 10_000;

interface CreateNoteInput {
  highlight?: Highlight;
  content?: string;
  positionY: number;
}

interface LessonNotesValue {
  notes: Note[];
  /** For optimistic edits (drag, placeholder); `refresh` restores the server's list */
  setNotes: Dispatch<SetStateAction<Note[]>>;
  refresh: () => Promise<void>;
  /** Creates a note and refreshes the list; the new id, or null on failure */
  create: (input: CreateNoteInput) => Promise<number | null>;
  /** Ids waiting out the undo window */
  pendingIds: number[];
  remove: (id: number) => void;
  undo: (id: number) => void;
  announcement: string;
  focusNoteId: number | null;
  focusNote: (id: number) => void;
  clearFocus: () => void;
}

const LessonNotesContext = createContext<LessonNotesValue | null>(null);

export function useLessonNotes() {
  const value = useContext(LessonNotesContext);
  if (!value) throw new Error("useLessonNotes needs a LessonNotesProvider");
  return value;
}

export function LessonNotesProvider({
  userId,
  lesson,
  enrollmentId,
  initialNotes,
  children,
}: {
  userId: number;
  lesson: Lesson;
  enrollmentId: string | undefined;
  initialNotes: Note[];
  children: ReactNode;
}) {
  const [notes, setNotes] = useState(initialNotes);
  // Deleted notes wait here for UNDO_WINDOW_MS; the request is only sent when it ends
  const [pendingIds, setPendingIds] = useState<number[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [announcement, setAnnouncement] = useState("");
  const [focusNoteId, setFocusNoteId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    setNotes(await getNotesByAuthorizedUserAndLesson(userId, lesson.slug));
  }, [userId, lesson.slug]);

  const create = useCallback(
    async ({ highlight, content, positionY }: CreateNoteInput) => {
      const result = await createNote(
        lesson,
        { id: enrollmentId ?? "" },
        positionY,
        userId,
        highlight,
        content,
      );
      if (!result.success) {
        console.error("Failed to create note:", result.error);
        return null;
      }
      // The note is saved: a failed refresh must not read as a failed create
      await refresh().catch((error) =>
        console.error("Failed to refresh notes:", error),
      );
      return result.id ?? null;
    },
    [lesson, enrollmentId, userId, refresh],
  );

  const finishDelete = useCallback(
    async (id: number) => {
      timers.current.delete(id);
      try {
        const result = await deleteNote(id, userId);
        if (result.ok) {
          setNotes((current) => current.filter((note) => note.id !== id));
          setPendingIds((ids) => ids.filter((x) => x !== id));
          return;
        }
      } catch (error) {
        console.error("Failed to delete note:", error);
      }
      // The delete failed: the note is back, as the server still has it
      setPendingIds((ids) => ids.filter((x) => x !== id));
      await refresh();
    },
    [userId, refresh],
  );

  const remove = useCallback(
    (id: number) => {
      setPendingIds((ids) => [...ids, id]);
      setAnnouncement("Note deleted");
      timers.current.set(
        id,
        setTimeout(() => finishDelete(id), UNDO_WINDOW_MS),
      );
    },
    [finishDelete],
  );

  const undo = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setPendingIds((ids) => ids.filter((x) => x !== id));
    setAnnouncement("Note restored");
  }, []);

  // Leaving the lesson (or closing the tab) makes pending deletes final
  useEffect(() => {
    const pending = timers.current;
    const flush = () => {
      for (const [id, timer] of pending) {
        clearTimeout(timer);
        finishDelete(id);
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [finishDelete]);

  const focusNote = useCallback((id: number) => setFocusNoteId(id), []);
  const clearFocus = useCallback(() => setFocusNoteId(null), []);

  const value = useMemo(
    () => ({
      notes,
      setNotes,
      refresh,
      create,
      pendingIds,
      remove,
      undo,
      announcement,
      focusNoteId,
      focusNote,
      clearFocus,
    }),
    [
      notes,
      refresh,
      create,
      pendingIds,
      remove,
      undo,
      announcement,
      focusNoteId,
      focusNote,
      clearFocus,
    ],
  );

  return (
    <LessonNotesContext.Provider value={value}>
      {children}
    </LessonNotesContext.Provider>
  );
}
