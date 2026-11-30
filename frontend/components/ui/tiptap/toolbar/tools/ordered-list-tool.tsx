import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { ListOrderedIcon } from "lucide-react";

export default function OrderedListTool({ editor }: { editor: Editor }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => editor.chain().focus().toggleOrderedList().run()}
      aria-pressed={editor?.isActive("orderedList")}
      title="Ordered list"
    >
      <ListOrderedIcon size={17} />
    </Button>
  );
}
