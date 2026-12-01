"use client";

import { Enrollment, Lesson, Note } from "@/types";
import { useState, useCallback, useEffect, useRef } from "react";
import { NoteBlock } from "./note-block";
import { updateNotePosition } from "@/lib/requests/notes";
import { useLessonNotes } from "./lesson-notes";
import { IconPlus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

function DeletedNoteRow({ onUndo }: { onUndo: () => void }) {
  return (
    // "note-block" keeps clicks here from opening the create-a-note popover
    <div className="note-block bg-subtle text-fg mr-8 ml-12 flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-sm">
      <span>Note deleted ·</span>
      <Button variant="link" size="sm" autoFocus onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}

export function NotesBar({
  userId,
  lesson,
}: {
  userId: number;
  lesson: Lesson;
}) {
  const {
    notes,
    setNotes,
    refresh: fetchNotes,
    create,
    pendingIds,
    remove,
    undo,
    announcement,
  } = useLessonNotes();
  const [draggedNote, setDraggedNote] = useState<Note | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const [, setNoteDisabled] = useState(false);
  const [focused, setFocused] = useState<number | null>(null);
  const [popoverY, setPopoverY] = useState<number | null>(null);
  const [popoverX, setPopoverX] = useState<number | null>(null);

  const [restoredId, setRestoredId] = useState<number | null>(null);
  const notesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateHeight = () => {
      const height =
        document.querySelector(".lesson-wrapper")?.scrollHeight || 0;
      setPageHeight(height);
    };

    updateHeight();

    window.addEventListener("resize", updateHeight);
    return () => {
      window.removeEventListener("resize", updateHeight);
    };
  }, [draggedNote]);

  const handleDragMove = useCallback(
    (e: MouseEvent) => {
      if (!draggedNote) return;
      let newPosition = e.pageY - dragOffset;

      if (newPosition < 50) {
        newPosition = 50;
      }

      if (pageHeight && newPosition > pageHeight - 350) {
        newPosition = pageHeight - 350;
      }

      setNotes((prev) =>
        prev.map((note) =>
          note.id === draggedNote.id
            ? { ...note, positionY: newPosition }
            : note,
        ),
      );
    },
    [draggedNote, dragOffset],
  );

  const handleDragEnd = useCallback(async () => {
    if (!draggedNote) return;

    document.removeEventListener("mousemove", handleDragMove);
    document.removeEventListener("mouseup", handleDragEnd);

    try {
      const currentNote = notes.find((n) => n.id === draggedNote.id);
      if (currentNote) {
        await updateNotePosition(draggedNote.id, currentNote.positionY, userId);
        await fetchNotes();
      }
    } catch (error) {
      console.error("Failed to update note position:", error);
      await fetchNotes();
    }

    setDraggedNote(null);
    setNoteDisabled(false);
  }, [draggedNote, notes, fetchNotes, handleDragMove]);

  const handleDragStart = (note: Note, e: React.MouseEvent) => {
    if (!(e.target as HTMLElement).closest(".grip-handle")) {
      return;
    }

    e.preventDefault();
    setDraggedNote(note);
    setDragOffset(e.pageY - note.positionY);
  };

  useEffect(() => {
    if (draggedNote) {
      document.addEventListener("mousemove", handleDragMove);
      document.addEventListener("mouseup", handleDragEnd);
      return () => {
        document.removeEventListener("mousemove", handleDragMove);
        document.removeEventListener("mouseup", handleDragEnd);
      };
    }
  }, [draggedNote, handleDragMove, handleDragEnd]);

  const createNoteAtY = async (posY: number) => {
    setNoteDisabled(true);
    const newNote: Note = {
      id: 0,
      content: "Loading...",
      lesson: lesson,
      enrollment: {} as Enrollment,
      positionY: posY + 50,
    };
    setNotes((prev) => [...prev, newNote]);

    const id = await create({ positionY: posY + 50 });
    if (id === null) setNotes((prev) => prev.filter((n) => n.id !== 0));

    setNoteDisabled(false);
  };

  const handleUndo = (id: number) => {
    undo(id);
    setRestoredId(id);
  };

  // Focus the restored note once it is back in the DOM
  useEffect(() => {
    if (restoredId === null) return;
    notesRef.current
      ?.querySelector<HTMLElement>(`[data-note-id="${restoredId}"] button`)
      ?.focus();
    setRestoredId(null);
  }, [restoredId]);

  return (
    <div className="">
      <div className="mt-5 mb-10 flex items-center justify-between px-8 pl-12">
        <h1 className="text-2xl font-extrabold">My Notes</h1>
        <Button
          variant="outline"
          size="icon"
          className="rounded-full"
          onClick={() => {
            const maxY =
              notes.length > 0
                ? Math.max(...notes.map((n) => n.positionY))
                : 30;
            createNoteAtY(notes.length > 0 ? maxY + 180 : 30);
          }}
          title="Create a note"
          aria-label="Create a note"
        >
          <IconPlus className="h-4 w-4" />
        </Button>
      </div>

      <div
        ref={notesRef}
        className="notes-bar relative w-full space-y-4"
        style={{ height: pageHeight + "px" }}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          // Don't open popover when clicking on note blocks or delete buttons
          if (
            target.closest(".note-block") ||
            target.closest("[data-testid='deleteNote']")
          ) {
            return;
          }
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const relativeY = e.clientY - rect.top;
          const relativeX = e.clientX - rect.right;
          setPopoverY(relativeY);
          setPopoverX(relativeX);
        }}
      >
        {/* aria-live, not role="status": the footer counts [role="status"] as answered quizzes */}
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>
        <p className="text-muted pointer-events-none absolute top-2 right-0 left-0 text-center text-sm">
          Click anywhere to create a note
        </p>

        {popoverY !== null && (
          <div
            className="bg-surface absolute z-30 rounded-lg border px-3 py-2 shadow-md"
            style={{
              top: `${popoverY}px`,
              right: `${Math.abs(popoverX ?? 0)}px`,
            }}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={async (e) => {
                e.stopPropagation();
                setPopoverY(null);
                setPopoverX(null);
                await createNoteAtY(popoverY);
              }}
            >
              Create a Note?
            </Button>
          </div>
        )}

        {notes.map((note) => (
          <div
            key={note.id}
            data-note-id={note.id}
            className={`absolute w-full -translate-y-1/2 transform transition-transform ${draggedNote?.id === note.id ? "cursor-grabbing" : ""} ${focused === note.id ? "z-20" : "z-0"}`}
            style={{
              top: `${note.positionY}px`,
              transform: `translateY(-50%)`,
            }}
            onMouseDown={(e) => handleDragStart(note, e)}
          >
            <div
              className={`flex flex-row items-center justify-center ${!focused || focused === note.id ? "opacity-100" : "opacity-30"} ${draggedNote?.id !== note.id ? "scale-100" : "scale-105"}`}
            >
              {pendingIds.includes(note.id) ? (
                <DeletedNoteRow onUndo={() => handleUndo(note.id)} />
              ) : (
                <NoteBlock
                  note={note}
                  authorizedUserId={userId}
                  onUpdate={fetchNotes}
                  onDelete={remove}
                  onFocus={setFocused}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
