import { act, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/react";
import { NoteEditor } from "@/components/droplets/lessons/note-taking/note-editor";

let editor: Editor | undefined;
jest.mock("@/components/ui/tiptap/toolbar/general-toolbar", () => ({
  __esModule: true,
  default: (props: { editor: Editor }) => {
    editor = props.editor;
    return null;
  },
}));

describe("NoteEditor", () => {
  it("keeps the From Mentor marker through an edit", async () => {
    const onChange = jest.fn();
    render(
      <NoteEditor
        initialContent='<p data-note-source="mentor"><strong>Q</strong></p><p>A</p>'
        onChange={onChange}
        onEscape={jest.fn()}
      />,
    );
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor!.commands.insertContentAt(1, "x");
    });
    expect(onChange).toHaveBeenCalled();
    const html = onChange.mock.calls.at(-1)[0] as string;
    expect(html).toContain('<p data-note-source="mentor"><strong>xQ');
    expect(html.match(/data-note-source/g)).toHaveLength(1);
  });
});
