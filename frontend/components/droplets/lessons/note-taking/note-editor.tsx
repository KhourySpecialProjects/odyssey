"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import type { EditorView } from "@tiptap/pm/view";
import DefaultToolbar from "@/components/ui/tiptap/toolbar/general-toolbar";

/** Keeps the "From Mentor" marker on a paragraph through edits. */
const NoteSource = Extension.create({
  name: "noteSource",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          noteSource: {
            default: null,
            keepOnSplit: false,
            parseHTML: (el) => el.getAttribute("data-note-source"),
            renderHTML: (attrs) =>
              attrs.noteSource ? { "data-note-source": attrs.noteSource } : {},
          },
        },
      },
    ];
  },
});

/** The Tiptap editor for one note; loaded only when a note is opened for editing. */
export function NoteEditor({
  initialContent,
  onChange,
  onEscape,
}: {
  initialContent: string;
  onChange: (html: string) => void;
  onEscape: () => void;
}) {
  const editor = useEditor({
    extensions: [
      Link.configure({
        autolink: true,
        linkOnPaste: true,
        openOnClick: false,
        HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
      }),
      Underline,
      NoteSource,
      StarterKit.configure({
        link: false,
        underline: false,
        trailingNode: false,
        listKeymap: false,
      }),
      Placeholder.configure({
        placeholder: "Type something...",
        emptyEditorClass:
          "cursor-text before:content-[attr(data-placeholder)] before:text-muted before:absolute before:top-3 before:left-3 before:pointer-events-none before:select-none",
      }),
    ],
    content: initialContent,
    autofocus: "end",
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class:
          "bg-surface text-fg min-h-22 max-h-48 w-full overflow-y-auto rounded-b-md border border-t-0 p-3 outline-none cursor-text",
      },
      handleKeyDown: (view: EditorView, event: KeyboardEvent) => {
        if (event.key === "Escape") {
          onEscape();
          return true;
        }
        if (
          event.key === "Tab" &&
          view.state.selection.$from.parent.type.name === "codeBlock"
        ) {
          event.preventDefault();
          view.dispatch(view.state.tr.insertText("\t"));
          return true;
        }
        return false;
      },
    },
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
  });

  if (!editor) return null;
  return (
    <div data-testid="note-editor">
      <div className="bg-subtle rounded-t-md border" data-testid="toolbar">
        <DefaultToolbar editor={editor} note />
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
