"use client";

import { useState } from "react";
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLessonNoteActions } from "./lesson-notes";

/** Adds a general note and opens it. Reads actions only, so it never re-renders on note changes. */
export function NewNoteButton({
  variant = "outline",
}: {
  variant?: "outline" | "brand";
}) {
  const { create, focusNote, setEditingId } = useLessonNoteActions();
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    try {
      const id = await create({ positionY: 0 });
      if (id === null) toast.error("Failed to create note");
      else {
        setEditingId(id);
        focusNote(id);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      data-new-note-button
      disabled={busy}
      onClick={add}
    >
      <IconPlus className="h-4 w-4" aria-hidden />
      New note
    </Button>
  );
}
