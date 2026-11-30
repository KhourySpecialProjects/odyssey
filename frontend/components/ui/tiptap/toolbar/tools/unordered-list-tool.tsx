import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { ListIcon } from "lucide-react";

export default function UnorderedListTool({ editor }: { editor: Editor }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => editor.chain().focus().toggleBulletList().run()}
      aria-pressed={editor?.isActive("bulletList")}
      title="Unordered list"
    >
      <ListIcon size={17} />
    </Button>
  );
}
