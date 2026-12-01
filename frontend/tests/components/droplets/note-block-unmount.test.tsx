import { act, fireEvent, render, screen } from "@testing-library/react";
import { NoteBlock } from "@/components/droplets/lessons/note-taking/note-block";
import { updateNoteContent } from "@/lib/requests/notes";
import type { Note } from "@/types";

jest.mock("@/lib/requests/notes", () => ({ updateNoteContent: jest.fn() }));
jest.mock("next-themes", () => ({ useTheme: () => ({ theme: "light" }) }));

// A stand-in editor: ProseMirror needs layout APIs jsdom lacks
let onUpdate: (arg: { editor: { getHTML: () => string } }) => void;
jest.mock("@tiptap/react", () => ({
  useEditor: (options: { onUpdate: typeof onUpdate }) => {
    onUpdate = options.onUpdate;
    return { getHTML: () => "", isActive: () => false, chain: jest.fn() };
  },
  EditorContent: () => <div data-testid="editor" />,
}));

const props = {
  note: { id: 4, content: "<p>old</p>", positionY: 0 } as Note,
  authorizedUserId: 1,
  onUpdate: jest.fn(),
  onDelete: jest.fn(),
  onFocus: jest.fn(),
};
const type = (html: string) =>
  act(() => onUpdate({ editor: { getHTML: () => html } }));

describe("NoteBlock unmount save", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(updateNoteContent).mockResolvedValue({ success: true });
  });

  it("saves an unsaved edit when the panel closes under it", async () => {
    const view = render(<NoteBlock {...props} />);
    type("<p>new</p>");

    view.unmount();

    expect(updateNoteContent).toHaveBeenCalledTimes(1);
    expect(updateNoteContent).toHaveBeenCalledWith(4, "<p>new</p>", 1);
    await act(async () => {});
    expect(props.onUpdate).toHaveBeenCalled();
  });

  it("saves nothing when the text is unchanged, or was already saved on blur", async () => {
    render(<NoteBlock {...props} />).unmount();
    expect(updateNoteContent).not.toHaveBeenCalled();

    const view = render(<NoteBlock {...props} />);
    type("<p>new</p>");
    fireEvent.blur(screen.getByTestId("editor"));
    expect(updateNoteContent).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(updateNoteContent).toHaveBeenCalledTimes(1);
  });
});
