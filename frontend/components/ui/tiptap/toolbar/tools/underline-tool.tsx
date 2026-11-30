import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { UnderlineIcon } from "lucide-react";

export default function UnderlineTool({ editor }: { editor: Editor }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => editor.chain().focus().toggleUnderline().run()}
      aria-pressed={editor?.isActive("underline")}
      title="Underline"
    >
      <UnderlineIcon size={17} />
    </Button>
  );
}
