import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { BoldIcon } from "lucide-react";

export default function BoldTool({ editor }: { editor: Editor }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => editor.chain().focus().toggleBold().run()}
      aria-pressed={editor?.isActive("bold")}
      title="Bold"
    >
      <BoldIcon size={17} />
    </Button>
  );
}
