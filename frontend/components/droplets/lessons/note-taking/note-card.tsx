"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import DOMPurify from "isomorphic-dompurify";
import { IconTrash } from "@tabler/icons-react";
import { Sparkles } from "lucide-react";
import { Note } from "@/types";
import { updateNoteContent } from "@/lib/requests/notes";
import { displayColor } from "@/lib/highlight-colors";
import { stripHtmlTags } from "@/lib/utils";
import { useAutosave } from "@/hooks/use-autosave";
import { Button } from "@/components/ui/button";

// Tiptap is only needed once a note is opened for editing
const NoteEditor = dynamic(
  () => import("./note-editor").then((mod) => mod.NoteEditor),
  {
    ssr: false,
    loading: () => (
      <div className="bg-subtle h-24 animate-pulse rounded-md" aria-hidden />
    ),
  },
);

const STATUS_TEXT = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  error: "Couldn't save",
} as const;

export function NoteCard({
  note,
  authorizedUserId,
  editing,
  onEdit,
  onStopEditing,
  onDelete,
  onSaved,
  onSaveFailed,
}: {
  note: Note;
  authorizedUserId: number;
  editing: boolean;
  onEdit: () => void;
  onStopEditing: () => void;
  onDelete: (noteId: number) => void;
  /** Called with the saved text, so the list updates without a refetch */
  onSaved: (noteId: number, content: string) => void;
  onSaveFailed: () => void;
}) {
  const save = useCallback(
    async (html: string) => {
      const result = await updateNoteContent(note.id, html, authorizedUserId);
      if (result.success) {
        onSaved(note.id, html);
        return true;
      }
      console.error("Failed to update note content");
      onSaveFailed();
      return false;
    },
    [note.id, authorizedUserId, onSaved, onSaveFailed],
  );
  const { state, schedule, flush } = useAutosave(save, note.content);

  // Shows what was typed while its save is still on the way
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? note.content;
  // Any way of leaving edit mode (Done, Esc, another note's Edit) sends the edit now
  useEffect(() => {
    if (!editing) flush();
  }, [editing, flush]);
  useEffect(() => {
    if (!editing && state === "saved") setDraft(null);
  }, [editing, state]);

  const quote = note.highlight?.text;
  const color = note.highlight ? displayColor(note.highlight.color) : undefined;
  const fromMentor = /<p\b[^>]*\sdata-note-source="mentor"/.test(text);
  const isEmpty = !stripHtmlTags(text).trim();

  const leaveEditing = () => {
    flush();
    onStopEditing();
  };

  return (
    <article
      data-testid="note-card"
      className="bg-surface text-fg flex flex-col gap-3 rounded-lg border p-3"
    >
      {quote && (
        <blockquote
          className="text-fg line-clamp-3 border-l-4 py-1 pl-3 text-sm"
          style={{
            borderLeftColor: color,
            backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)`,
          }}
        >
          {quote}
        </blockquote>
      )}

      {fromMentor && (
        <span className="border-mentor-line bg-mentor-soft text-mentor-text flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium">
          <Sparkles className="text-mentor h-3 w-3" aria-hidden />
          From Mentor
        </span>
      )}

      {editing ? (
        <NoteEditor
          initialContent={text}
          onChange={(html) => {
            setDraft(html);
            schedule(html);
          }}
          onEscape={leaveEditing}
        />
      ) : (
        <div
          data-testid="note-text"
          className="prose prose-sm dark:prose-invert max-w-none cursor-text"
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest("a")) onEdit();
          }}
        >
          {isEmpty ? (
            <p className="text-muted">Empty note</p>
          ) : (
            <div
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(text, {
                  ADD_ATTR: ["target"],
                }),
              }}
            />
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <span className="text-muted text-xs">{STATUS_TEXT[state]}</span>
        <div className="ml-auto flex items-center gap-1">
          {state === "error" && (
            <Button type="button" variant="link" size="sm" onClick={flush}>
              Retry
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={editing ? leaveEditing : onEdit}
          >
            {editing ? "Done" : "Edit"}
          </Button>
          <Button
            type="button"
            variant="danger-ghost"
            size="icon-sm"
            aria-label="Delete note"
            data-testid="deleteNote"
            onClick={() => onDelete(note.id)}
          >
            <IconTrash className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>
    </article>
  );
}
