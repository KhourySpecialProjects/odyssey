import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { ItalicIcon } from "lucide-react";

export default function ItalicTool({ editor }: { editor: Editor }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => editor.chain().focus().toggleItalic().run()}
      aria-pressed={editor?.isActive("italic")}
      title="Italicize"
    >
      <ItalicIcon size={17} />
    </Button>
  );
}
