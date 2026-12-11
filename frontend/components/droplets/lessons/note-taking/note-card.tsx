"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import DOMPurify from "isomorphic-dompurify";
import { IconTrash } from "@tabler/icons-react";
import { Sparkles } from "lucide-react";
import { Note } from "@/types";
import { updateNoteContent } from "@/lib/requests/notes";
import { displayColor } from "@/lib/highlight-colors";
import { cn, stripHtmlTags } from "@/lib/utils";
import { useAutosave } from "@/hooks/use-autosave";
import { Button } from "@/components/ui/button";
import { showHighlight } from "@/lib/show-marks";
import { useNoteLinkStore } from "@/stores/note-link-store";
import { usePanelControls } from "../side-panel/use-panel-controls";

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
  canJump = false,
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
  /** The note's highlight is drawn in the lesson, so its quote can jump there */
  canJump?: boolean;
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

  const highlightId = note.highlight?.id;
  const lit = useNoteLinkStore(
    (s) => highlightId !== undefined && s.lit?.highlightId === highlightId,
  );
  const [missing, setMissing] = useState(false);
  const { setExpanded } = usePanelControls();
  const light = (on: boolean) => {
    if (highlightId === undefined) return;
    const { lit: now, setLit } = useNoteLinkStore.getState();
    if (on) setLit({ highlightId, from: "note" });
    else if (now?.highlightId === highlightId && now.from === "note")
      setLit(null);
  };

  const showInLesson = () => {
    if (highlightId === undefined) return;
    // A phone's full-screen panel hides the lesson, so it closes first
    if (!window.matchMedia?.("(min-width: 640px)").matches) setExpanded(false);
    const root = document.querySelector(".lesson-wrapper");
    setMissing(!root || showHighlight(root, highlightId) === "missing");
  };

  const leaveEditing = () => {
    flush();
    onStopEditing();
  };

  return (
    <article
      data-testid="note-card"
      className={cn(
        "bg-surface text-fg flex flex-col gap-3 rounded-lg border p-3",
        lit && "border-[var(--rc-accent)] ring-1 ring-[var(--rc-accent)]",
      )}
      onMouseEnter={() => light(true)}
      onMouseLeave={(e) => {
        if (!e.currentTarget.contains(document.activeElement)) light(false);
      }}
      onFocus={() => light(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) light(false);
      }}
    >
      {quote && (
        <blockquote
          className="text-fg border-l-4 py-1 pl-3 text-sm"
          style={{
            borderLeftColor: color,
            backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)`,
          }}
        >
          {canJump && highlightId !== undefined ? (
            <button
              type="button"
              aria-label={`Show in lesson: ${quote}`}
              className="line-clamp-3 w-full cursor-pointer text-left"
              onClick={showInLesson}
            >
              {quote}
            </button>
          ) : (
            <span className="line-clamp-3">{quote}</span>
          )}
          <p
            aria-live="polite"
            className={cn("text-muted text-xs", missing && "mt-1")}
          >
            {missing && "Couldn't find that passage in the lesson."}
          </p>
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
