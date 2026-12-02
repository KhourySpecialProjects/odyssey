"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IconNotebook } from "@tabler/icons-react";
import { Lesson, Note } from "@/types";
import { NoteBlock } from "./note-block";
import { NewNoteButton } from "./new-note-button";
import { useLessonNotes } from "./lesson-notes";
import { orderNotes } from "@/lib/note-order";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

function DeletedNoteRow({ onUndo }: { onUndo: () => void }) {
  return (
    <div className="bg-subtle text-fg flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-sm">
      <span>Note deleted ·</span>
      <Button variant="link" size="sm" autoFocus onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="px-4 py-3">
      <h3 id={id} className="text-muted mb-2 text-xs font-semibold uppercase">
        {title}
      </h3>
      <ul aria-labelledby={id} className="space-y-3">
        {children}
      </ul>
    </section>
  );
}

export function NotesBar({
  userId,
}: {
  userId: number;
  /** Kept for the wrapper's call; the list no longer needs it */
  lesson?: Lesson;
}) {
  const {
    notes,
    placement,
    pendingIds,
    remove,
    undo,
    refresh,
    announcement,
    focusNoteId,
    clearFocus,
  } = useLessonNotes();
  const [restoredId, setRestoredId] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Until the lesson has been read, order by the saved positions so nothing flashes as detached
  const ordered = useMemo(
    () =>
      placement
        ? orderNotes(notes, placement.placed, placement.regions)
        : orderNotes(
            notes,
            notes.flatMap((n) => (n.highlight ? [n.highlight] : [])),
            [],
          ),
    [notes, placement],
  );

  const handleUndo = (id: number) => {
    undo(id);
    setRestoredId(id);
  };

  // Focus the restored note once it is back in the DOM
  useEffect(() => {
    if (restoredId === null) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-note-id="${restoredId}"] button`)
      ?.focus();
    setRestoredId(null);
  }, [restoredId]);

  // Open a new note for typing: its editor if it has mounted, else its first button
  useEffect(() => {
    if (focusNoteId === null) return;
    const item = listRef.current?.querySelector<HTMLElement>(
      `[data-note-id="${focusNoteId}"]`,
    );
    if (!item) return;
    item.scrollIntoView?.({ block: "nearest" });
    const focusIt = () =>
      (
        item.querySelector<HTMLElement>('[contenteditable="true"]') ??
        item.querySelector<HTMLElement>("button")
      )?.focus();
    focusIt();
    const frame = requestAnimationFrame(() => {
      if (!item.contains(document.activeElement)) focusIt();
    });
    clearFocus();
    return () => cancelAnimationFrame(frame);
  }, [focusNoteId, notes, clearFocus]);

  const renderNote = (note: Note) => (
    <li key={note.id} data-note-id={note.id}>
      {pendingIds.includes(note.id) ? (
        <DeletedNoteRow onUndo={() => handleUndo(note.id)} />
      ) : (
        <NoteBlock
          note={note}
          authorizedUserId={userId}
          onUpdate={refresh}
          onDelete={remove}
        />
      )}
    </li>
  );

  return (
    <div ref={listRef}>
      {/* aria-live, not role="status": the footer counts [role="status"] as answered quizzes */}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {notes.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={<IconNotebook className="text-muted h-6 w-6" aria-hidden />}
            title="No notes yet"
            message="Write a note here, or highlight text in the lesson and add a note to it."
            action={<NewNoteButton variant="brand" />}
          />
        </div>
      ) : (
        <>
          {ordered.general.length > 0 && (
            <Section id="notes-general" title="General">
              {ordered.general.map(renderNote)}
            </Section>
          )}
          {ordered.linked.length > 0 && (
            <Section id="notes-linked" title="In this lesson">
              {ordered.linked.map(renderNote)}
            </Section>
          )}
          {ordered.detached.length > 0 && (
            <Section id="notes-detached" title="Text no longer in this lesson">
              {ordered.detached.map(renderNote)}
            </Section>
          )}
        </>
      )}
    </div>
  );
}
