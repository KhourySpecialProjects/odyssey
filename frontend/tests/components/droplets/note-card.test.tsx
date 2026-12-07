import { act, fireEvent, render, screen } from "@testing-library/react";
import { NoteCard } from "@/components/droplets/lessons/note-taking/note-card";
import { updateNoteContent } from "@/lib/requests/notes";
import type { Note } from "@/types";
import { showHighlight } from "@/lib/show-marks";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";
import { useNoteLinkStore } from "@/stores/note-link-store";

jest.mock("@/lib/show-marks", () => ({ showHighlight: jest.fn() }));

jest.mock("@/lib/requests/notes", () => ({ updateNoteContent: jest.fn() }));

// The real editor needs Tiptap and layout; this stand-in reports typed text and Esc
jest.mock("@/components/droplets/lessons/note-taking/note-editor", () => ({
  NoteEditor: ({
    initialContent,
    onChange,
    onEscape,
  }: {
    initialContent: string;
    onChange: (html: string) => void;
    onEscape: () => void;
  }) => (
    <input
      aria-label="note editor"
      defaultValue={initialContent}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === "Escape" && onEscape()}
    />
  ),
}));
jest.mock("next/dynamic", () => () => {
  const Lazy = (props: object) => {
    const {
      NoteEditor,
    } = require("@/components/droplets/lessons/note-taking/note-editor");
    return <NoteEditor {...props} />;
  };
  return Lazy;
});

const makeNote = (over: Partial<Note> = {}) =>
  ({ id: 4, content: "<p>old</p>", positionY: 0, ...over }) as Note;
const props = () => ({
  note: makeNote(),
  authorizedUserId: 1,
  editing: false,
  onEdit: jest.fn(),
  onStopEditing: jest.fn(),
  onDelete: jest.fn(),
  onSaved: jest.fn(),
  onSaveFailed: jest.fn(),
});
const type = (text: string) =>
  fireEvent.change(screen.getByLabelText("note editor"), {
    target: { value: text },
  });
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe("NoteCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.mocked(updateNoteContent).mockResolvedValue({ success: true });
  });
  afterEach(() => jest.useRealTimers());

  describe("read-only view", () => {
    it("shows the quote in the highlight's display colour", () => {
      const note = makeNote({
        highlight: { text: "the quote", color: "#fff300" } as Note["highlight"],
      });
      render(<NoteCard {...props()} note={note} />);

      expect(screen.getByText("the quote").closest("blockquote")).toHaveStyle({
        borderLeftColor: "#fef08a",
      });
    });

    it("renders formatted text without an editor until Edit", () => {
      const p = props();
      render(
        <NoteCard {...p} note={makeNote({ content: "<p><b>bold</b></p>" })} />,
      );

      expect(screen.getByText("bold").tagName).toBe("B");
      expect(screen.queryByLabelText("note editor")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Edit" }));
      expect(p.onEdit).toHaveBeenCalledTimes(1);
    });

    it("opens the editor on a click on the text but not on a link", () => {
      const p = props();
      render(
        <NoteCard
          {...p}
          note={makeNote({
            content:
              '<p>see <a href="https://x.test" target="_blank">link</a></p>',
          })}
        />,
      );

      fireEvent.click(screen.getByRole("link", { name: "link" }));
      expect(p.onEdit).not.toHaveBeenCalled();
      expect(screen.getByRole("link")).toHaveAttribute("target", "_blank");
      fireEvent.click(screen.getByText(/see/));
      expect(p.onEdit).toHaveBeenCalledTimes(1);
    });
  });

  describe("autosave", () => {
    it("saves once, 800 ms after the last keystroke", async () => {
      render(<NoteCard {...props()} editing />);

      type("<p>a</p>");
      await advance(500);
      type("<p>ab</p>");
      await advance(799);
      expect(updateNoteContent).not.toHaveBeenCalled();
      await advance(1);

      expect(updateNoteContent).toHaveBeenCalledTimes(1);
      expect(updateNoteContent).toHaveBeenCalledWith(4, "<p>ab</p>", 1);
    });

    it("shows Saving… then Saved and reports the saved text", async () => {
      let finish!: (v: { success: boolean }) => void;
      jest
        .mocked(updateNoteContent)
        .mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const p = props();
      render(<NoteCard {...p} editing />);

      type("<p>new</p>");
      await advance(800);
      expect(screen.getByText("Saving…")).toBeInTheDocument();
      await act(async () => finish({ success: true }));

      expect(screen.getByText("Saved")).toBeInTheDocument();
      expect(p.onSaved).toHaveBeenCalledWith(4, "<p>new</p>");
    });

    it("keeps one request in flight and sends the latest text after it", async () => {
      let finish!: (v: { success: boolean }) => void;
      jest
        .mocked(updateNoteContent)
        .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      render(<NoteCard {...props()} editing />);

      type("<p>one</p>");
      await advance(800);
      type("<p>two</p>");
      await advance(800);
      expect(updateNoteContent).toHaveBeenCalledTimes(1);
      await act(async () => finish({ success: true }));

      expect(updateNoteContent).toHaveBeenCalledTimes(2);
      expect(updateNoteContent).toHaveBeenLastCalledWith(4, "<p>two</p>", 1);
    });

    it("shows Couldn't save with Retry, announces it, and Retry sends again", async () => {
      jest.spyOn(console, "error").mockImplementation();
      jest.mocked(updateNoteContent).mockResolvedValueOnce({ success: false });
      const p = props();
      render(<NoteCard {...p} editing />);

      type("<p>new</p>");
      await advance(800);
      expect(screen.getByText("Couldn't save")).toBeInTheDocument();
      expect(p.onSaveFailed).toHaveBeenCalledTimes(1);

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      });

      expect(updateNoteContent).toHaveBeenCalledTimes(2);
      expect(screen.getByText("Saved")).toBeInTheDocument();
    });
  });

  describe("flushing", () => {
    it.each([
      [
        "Esc",
        () =>
          fireEvent.keyDown(screen.getByLabelText("note editor"), {
            key: "Escape",
          }),
      ],
      [
        "Done",
        () => fireEvent.click(screen.getByRole("button", { name: "Done" })),
      ],
      ["pagehide", () => window.dispatchEvent(new Event("pagehide"))],
    ])("saves an unsaved edit at once on %s", async (_, act_) => {
      const p = props();
      render(<NoteCard {...p} editing />);
      type("<p>new</p>");

      await act(async () => act_());

      expect(updateNoteContent).toHaveBeenCalledWith(4, "<p>new</p>", 1);
      if (_ !== "pagehide") expect(p.onStopEditing).toHaveBeenCalled();
    });

    it("saves at once when another note's Edit takes the editor away", async () => {
      const p = props();
      const view = render(<NoteCard {...p} editing />);
      type("<p>new</p>");

      view.rerender(<NoteCard {...p} editing={false} />);

      expect(updateNoteContent).toHaveBeenCalledWith(4, "<p>new</p>", 1);
      await act(async () => {});
    });

    it("saves an unsaved edit when the panel closes under it", async () => {
      const view = render(<NoteCard {...props()} editing />);
      type("<p>new</p>");

      view.unmount();

      expect(updateNoteContent).toHaveBeenCalledTimes(1);
      expect(updateNoteContent).toHaveBeenCalledWith(4, "<p>new</p>", 1);
      await act(async () => {});
    });

    it("saves nothing when the text is unchanged or already saved", async () => {
      render(<NoteCard {...props()} editing />).unmount();
      expect(updateNoteContent).not.toHaveBeenCalled();

      const view = render(<NoteCard {...props()} editing />);
      type("<p>new</p>");
      await advance(800);
      view.unmount();
      await act(async () => {});
      expect(updateNoteContent).toHaveBeenCalledTimes(1);
    });
  });

  it("shows a From Mentor label only for notes saved from Mentor", () => {
    const html = '<p data-note-source="mentor"><strong>Q</strong></p><p>A</p>';
    const view = render(
      <NoteCard {...props()} note={makeNote({ content: html })} />,
    );
    expect(screen.getByText("From Mentor")).toBeInTheDocument();
    view.rerender(<NoteCard {...props()} note={makeNote()} />);
    expect(screen.queryByText("From Mentor")).not.toBeInTheDocument();
  });

  it("deletes through onDelete", () => {
    const p = props();
    render(<NoteCard {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete note" }));
    expect(p.onDelete).toHaveBeenCalledWith(4);
  });
});

describe("NoteCard text link", () => {
  const linked = () =>
    makeNote({
      highlight: { id: 9, text: "inner joins", color: "#fff300" },
    } as Partial<Note>);
  const root = document.createElement("div");

  beforeEach(() => {
    jest.clearAllMocks();
    useNoteLinkStore.setState({ lit: null });
    root.className = "lesson-wrapper";
    document.body.append(root);
    window.matchMedia = (() => ({ matches: true })) as never;
  });
  afterEach(() => root.remove());

  it("has no jump for a general note", () => {
    render(<NoteCard {...props()} />);
    expect(screen.queryByRole("button", { name: /Show in lesson/ })).toBeNull();
  });

  it("has no jump for a note whose text isn't drawn", () => {
    render(<NoteCard {...props()} note={linked()} />);
    expect(screen.queryByRole("button", { name: /Show in lesson/ })).toBeNull();
  });

  it.each([
    [true, "notes"],
    [false, null],
  ])("on a wide screen (%s) the panel is %s after a jump", (wide, panel) => {
    window.matchMedia = (() => ({ matches: wide })) as never;
    useLessonPanelStore.setState({ panel: "notes" });
    jest.mocked(showHighlight).mockImplementation(() => {
      expect(useLessonPanelStore.getState().panel).toBe(panel);
      return "shown";
    });
    render(<NoteCard {...props()} note={linked()} canJump />);
    fireEvent.click(screen.getByRole("button", { name: /Show in lesson/ }));
    expect(showHighlight).toHaveBeenCalled();
  });

  it("jumps to the text, and says so when it isn't on the page", () => {
    jest.mocked(showHighlight).mockReturnValue("missing");
    render(<NoteCard {...props()} note={linked()} canJump />);

    fireEvent.click(
      screen.getByRole("button", { name: "Show in lesson: inner joins" }),
    );

    expect(showHighlight).toHaveBeenCalledWith(root, 9);
    expect(
      screen.getByText("Couldn't find that passage in the lesson."),
    ).toBeInTheDocument();
  });

  it("hover and focus set lit, leaving clears it, and a lit card is styled", () => {
    render(<NoteCard {...props()} note={linked()} canJump />);
    const card = screen.getByTestId("note-card");

    fireEvent.mouseEnter(card);
    expect(useNoteLinkStore.getState().lit).toEqual({
      highlightId: 9,
      from: "note",
    });
    expect(card.className).toContain("border-[var(--rc-accent)]");
    fireEvent.mouseLeave(card);
    expect(useNoteLinkStore.getState().lit).toBeNull();

    fireEvent.focus(screen.getByRole("button", { name: /Show in lesson/ }));
    expect(useNoteLinkStore.getState().lit?.highlightId).toBe(9);
    fireEvent.blur(screen.getByRole("button", { name: /Show in lesson/ }));
    expect(useNoteLinkStore.getState().lit).toBeNull();
  });
});
