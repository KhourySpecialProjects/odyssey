"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { IconNotebook } from "@tabler/icons-react";
import { Note } from "@/types";
import { NoteCard } from "./note-card";
import { NewNoteButton } from "./new-note-button";
import { useLessonNotes } from "./lesson-notes";
import { orderNotes } from "@/lib/note-order";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

function DeletedNoteRow({ onUndo }: { onUndo: () => void }) {
  return (
    <div className="bg-surface text-fg flex w-full items-center gap-2 rounded-lg border p-3 text-sm">
      <span>Note deleted ·</span>
      <Button variant="link" size="sm" autoFocus onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const id = useId();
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

export function NotesBar({ userId }: { userId: number }) {
  const {
    notes,
    placement,
    pendingIds,
    remove,
    undo,
    announcement,
    focusNoteId,
    clearFocus,
    editingId,
    setEditingId,
    setNoteContent,
    announce,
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

  // Bring the note asked for into view
  useEffect(() => {
    if (focusNoteId === null) return;
    const item = listRef.current?.querySelector<HTMLElement>(
      `[data-note-id="${focusNoteId}"]`,
    );
    if (!item) return;
    item.scrollIntoView?.({ block: "nearest" });
    clearFocus();
    // The panel's open focus runs after this effect, so type on the next frame
    const editor = () =>
      item.querySelector<HTMLElement>("[contenteditable='true']");
    if (editingId !== focusNoteId) return;
    const focusLater = (el: HTMLElement) =>
      requestAnimationFrame(() => el.focus());
    const found = editor();
    if (found) return void focusLater(found);
    // The editor loads lazily: wait for it
    const watch = new MutationObserver(() => {
      const el = editor();
      if (!el) return;
      watch.disconnect();
      focusLater(el);
    });
    watch.observe(item, { childList: true, subtree: true });
    setTimeout(() => watch.disconnect(), 3000);
  }, [focusNoteId, notes, clearFocus, editingId]);

  const renderNote = (note: Note, canJump = false) => (
    <li key={note.id} data-note-id={note.id}>
      {pendingIds.includes(note.id) ? (
        <DeletedNoteRow onUndo={() => handleUndo(note.id)} />
      ) : (
        <NoteCard
          note={note}
          authorizedUserId={userId}
          editing={editingId === note.id}
          onEdit={() => setEditingId(note.id)}
          onStopEditing={() => setEditingId(null)}
          onDelete={remove}
          onSaved={setNoteContent}
          onSaveFailed={() => announce("Couldn't save note")}
          canJump={canJump}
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
            <Section title="General">
              {ordered.general.map((note) => renderNote(note))}
            </Section>
          )}
          {ordered.linked.length > 0 && (
            <Section title="In this lesson">
              {ordered.linked.map((note) => renderNote(note, true))}
            </Section>
          )}
          {ordered.detached.length > 0 && (
            <Section title="Text no longer in this lesson">
              {ordered.detached.map((note) => renderNote(note))}
            </Section>
          )}
        </>
      )}
    </div>
  );
}
