import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { StrikethroughIcon } from "lucide-react";

export default function StrikeTool({ editor }: { editor: Editor }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => editor.chain().focus().toggleStrike().run()}
      aria-pressed={editor?.isActive("strike")}
      title="Strikethrough"
    >
      <StrikethroughIcon size={17} />
    </Button>
  );
}
