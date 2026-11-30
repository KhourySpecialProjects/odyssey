import { Button } from "@/components/ui/button";
import { Editor } from "@tiptap/react";
import { Heading1 } from "lucide-react";
import { Heading2 } from "lucide-react";
import { Heading3 } from "lucide-react";

export default function HeadingTool({
  editor,
  number,
}: {
  editor: Editor;
  number: number;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() =>
        editor
          .chain()
          .focus()
          .toggleHeading({ level: number as 1 | 2 | 3 })
          .run()
      }
      aria-pressed={editor?.isActive("heading", { level: number })}
      title={
        number === 1 ? "Heading 1" : number === 2 ? "Heading 2" : "Heading 3"
      }
    >
      {(() => {
        switch (number) {
          case 1:
            return <Heading1 size={17} />;
          case 2:
            return <Heading2 size={17} />;
          default:
            return <Heading3 size={17} />;
        }
      })()}
    </Button>
  );
}
