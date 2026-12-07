"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { HIGHLIGHT_CLASS } from "@/lib/highlight-regions";
import { MarkOutline } from "@/components/ui/mark-outline";
import { useNoteLinkStore } from "@/stores/note-link-store";
import { useLessonNotes } from "./lesson-notes";

/**
 * Rings the text of the lit note's highlight; a code-block piece outlines its
 * block instead, as CodeMirror redraws its own DOM. Renders nothing else.
 */
export function NoteTextLinks() {
  const { notes, pendingIds } = useLessonNotes();
  const lit = useNoteLinkStore((s) => s.lit);
  const [block, setBlock] = useState<HTMLElement | null>(null);

  const linked = useMemo(
    () =>
      new Set(
        notes.flatMap((n) =>
          n.highlight?.id !== undefined && !pendingIds.includes(n.id)
            ? [n.highlight.id]
            : [],
        ),
      ),
    [notes, pendingIds],
  );
  useEffect(() => {
    useNoteLinkStore.getState().setLinkedIds(linked);
    return () => useNoteLinkStore.getState().setLinkedIds(new Set());
  }, [linked]);

  const highlightId = lit?.highlightId;
  useEffect(() => {
    if (highlightId === undefined) return;
    const pieces = Array.from(
      document.querySelectorAll<HTMLElement>(
        `.lesson-wrapper .${HIGHLIGHT_CLASS}[data-highlight-id="${highlightId}"]`,
      ),
    );
    const plain = pieces.filter((p) => !p.closest(".cm-content"));
    plain.forEach((p) => p.classList.add("lesson-mark--lit"));
    const code = pieces.find((p) => p.closest(".cm-content"));
    setBlock(code?.closest<HTMLElement>("[data-lesson-block]") ?? null);
    return () => {
      plain.forEach((p) => p.classList.remove("lesson-mark--lit"));
      setBlock(null);
    };
  }, [highlightId]);

  return block
    ? createPortal(
        <MarkOutline
          box={{
            top: 0,
            left: 0,
            width: block.offsetWidth,
            height: block.offsetHeight,
          }}
          target={false}
        />,
        block,
      )
    : null;
}
