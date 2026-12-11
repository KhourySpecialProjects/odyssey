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
import type {
  HighlightBlock,
  PlacedHighlight,
} from "@/lib/highlight-placement";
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

/** Where the lesson drew each highlight, published by LessonRenderer */
export interface NotePlacement {
  placed: PlacedHighlight[];
  regions: HighlightBlock[];
}

interface LessonNoteActions {
  /** For optimistic edits; `refresh` restores the server's list */
  setNotes: Dispatch<SetStateAction<Note[]>>;
  refresh: () => Promise<void>;
  /** Creates a note and refreshes the list; the new id, or null on failure */
  create: (input: CreateNoteInput) => Promise<number | null>;
  remove: (id: number) => void;
  undo: (id: number) => void;
  focusNote: (id: number) => void;
  /** The id of the note linked to this highlight, or null */
  noteIdForHighlight: (highlightId: number) => number | null;
  clearFocus: () => void;
  setPlacement: (placement: NotePlacement | null) => void;
  /** The one note being edited, or null */
  setEditingId: (id: number | null) => void;
  /** Puts saved text into the list without a refetch */
  setNoteContent: (id: number, content: string) => void;
  announce: (message: string) => void;
}

interface LessonNotesState {
  notes: Note[];
  /** Ids waiting out the undo window */
  pendingIds: number[];
  announcement: string;
  focusNoteId: number | null;
  /** Null until the lesson has been read */
  placement: NotePlacement | null;
  editingId: number | null;
}

// Two contexts so actions-only readers (lesson, Mentor) skip state re-renders
const ActionsContext = createContext<LessonNoteActions | null>(null);
const StateContext = createContext<LessonNotesState | null>(null);

/** Stable actions only; never re-renders on note changes */
export function useLessonNoteActions() {
  const value = useContext(ActionsContext);
  if (!value)
    throw new Error("useLessonNoteActions needs a LessonNotesProvider");
  return value;
}

export function useLessonNotes() {
  const actions = useContext(ActionsContext);
  const state = useContext(StateContext);
  if (!actions || !state)
    throw new Error("useLessonNotes needs a LessonNotesProvider");
  return { ...state, ...actions };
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
  const [placement, setPlacement] = useState<NotePlacement | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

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
      setEditingId((current) => (current === id ? null : current));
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

  const setNoteContent = useCallback(
    (id: number, content: string) =>
      setNotes((current) =>
        current.map((note) => (note.id === id ? { ...note, content } : note)),
      ),
    [],
  );
  // A trailing space makes a repeated message a change, so it is announced again
  const announce = useCallback(
    (message: string) =>
      setAnnouncement((current) =>
        current === message ? `${message}\u00a0` : message,
      ),
    [],
  );

  const focusNote = useCallback((id: number) => setFocusNoteId(id), []);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const noteIdForHighlight = useCallback(
    (highlightId: number) =>
      notesRef.current.find((n) => n.highlight?.id === highlightId)?.id ?? null,
    [],
  );
  const clearFocus = useCallback(() => setFocusNoteId(null), []);

  const actions = useMemo(
    () => ({
      setNotes,
      refresh,
      create,
      remove,
      undo,
      focusNote,
      noteIdForHighlight,
      clearFocus,
      setPlacement,
      setEditingId,
      setNoteContent,
      announce,
    }),
    [
      refresh,
      create,
      remove,
      undo,
      focusNote,
      noteIdForHighlight,
      clearFocus,
      setNoteContent,
      announce,
    ],
  );
  const state = useMemo(
    () => ({
      notes,
      pendingIds,
      announcement,
      focusNoteId,
      placement,
      editingId,
    }),
    [notes, pendingIds, announcement, focusNoteId, placement, editingId],
  );

  return (
    <ActionsContext.Provider value={actions}>
      <StateContext.Provider value={state}>{children}</StateContext.Provider>
    </ActionsContext.Provider>
  );
}
