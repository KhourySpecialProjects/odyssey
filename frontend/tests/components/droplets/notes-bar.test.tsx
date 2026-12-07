import { useEffect, useState } from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  getNotesByAuthorizedUserAndLesson,
  updateNotePosition,
  deleteNote,
  createNote,
  updateNoteContent,
} from "@/lib/requests/notes";
import { getEnrollByID } from "@/lib/requests/enrollment-server";
import { NotesBar } from "@/components/droplets/lessons/note-taking/notes-bar";
import {
  LessonNotesProvider,
  useLessonNoteActions,
} from "@/components/droplets/lessons/note-taking/lesson-notes";
import { LessonSidePanel } from "@/components/droplets/lessons/side-panel/lesson-side-panel";
import { MentorSlotProvider } from "@/components/droplets/lessons/side-panel/mentor-slot";
import type { PlacedHighlight } from "@/lib/highlight-placement";
import { DropletStatus, DropletType, FocusArea, Lesson, Tag } from "@/types";

jest.mock("@/lib/requests/notes");
jest.mock("@/lib/requests/enrollment-server", () => ({
  getEnrollByID: jest.fn(),
}));

// The real editor needs Tiptap and layout
jest.mock("next/dynamic", () => () => {
  const Lazy = ({ onChange }: { onChange: (html: string) => void }) => (
    <button
      data-testid="note-editor"
      contentEditable
      suppressContentEditableWarning
      onClick={() => onChange("<p>typed</p>")}
    >
      type
    </button>
  );
  return Lazy;
});

jest.mock("next-themes", () => ({
  useTheme: jest.fn(() => ({ theme: "light" })),
}));

// Stands in for LessonRenderer: publishes where each highlight is drawn
function Publish() {
  const { setPlacement } = useLessonNoteActions();
  useEffect(() => {
    setPlacement({
      placed: [
        {
          id: 20,
          blockId: 1,
          position: { start: 0, end: 3 },
        } as PlacedHighlight,
      ],
      regions: [{ id: 1, text: "" }],
    });
  }, [setPlacement]);
  return null;
}

describe("NotesBar", () => {
  const mockLesson: Lesson = {
    id: 1,
    name: "Test Lesson",
    slug: "test-lesson",
    type: "standard",
    droplets: [],
    notes: "",
    blocks: [],
    orderIndex: 1,
  };

  const mockDroplet = {
    id: 1,
    name: "Test Droplet",
    slug: "test-droplet",
    isHidden: false,
    focusArea: "personal" as FocusArea,
    type: "knowledge" as DropletType,
    tags: [{ id: 1, name: "React" }] as Tag[],
    learningObjectives: [],
    status: "published" as DropletStatus,
  };

  const mockEnrollment = {
    id: "1",
    authorizedUser: { id: 1 },
    droplet: mockDroplet,
    viewedLessons: [],
    isComplete: false,
    rating: 5,
    notes: [],
    isFirstTime: false,
    isArchived: false,
  };

  const mockInitNotes = [
    {
      id: 1,
      content: "Test note 1",
      positionY: 100,
      blockId: 1,
      enrollmentId: 1,
      lesson: mockLesson,
      enrollment: mockEnrollment,
    } as any,
    {
      id: 2,
      content: "Test note 2",
      positionY: 300,
      blockId: 1,
      enrollmentId: 1,
      lesson: mockLesson,
      enrollment: mockEnrollment,
    } as any,
  ];

  const defaultProps = { userId: 1 };
  const renderBar = (
    initialNotes = mockInitNotes,
    enrollmentId: string | undefined = "123",
  ) =>
    render(
      <LessonNotesProvider
        userId={1}
        lesson={mockLesson}
        enrollmentId={enrollmentId}
        initialNotes={initialNotes}
      >
        <NotesBar {...defaultProps} />
      </LessonNotesProvider>,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    (getNotesByAuthorizedUserAndLesson as jest.Mock).mockResolvedValue(
      mockInitNotes,
    );
    (updateNotePosition as jest.Mock).mockResolvedValue({ success: true });
    (deleteNote as jest.Mock).mockResolvedValue({ ok: true });
    (createNote as jest.Mock).mockResolvedValue({ success: true, id: 9 });
    (updateNoteContent as jest.Mock).mockResolvedValue({ success: true });
  });

  describe("Sections", () => {
    const placedNotes = [
      { ...mockInitNotes[0], id: 1, content: "general old" },
      { ...mockInitNotes[0], id: 4, content: "general new" },
      {
        ...mockInitNotes[0],
        id: 2,
        content: "on highlight",
        highlight: { id: 20, blockId: 1, position: { start: 0, end: 3 } },
      },
      {
        ...mockInitNotes[0],
        id: 3,
        content: "gone",
        highlight: { id: 30, blockId: 1, position: { start: 0, end: 3 } },
      },
    ];

    it("shows General, the lesson's notes, then notes whose text is gone", async () => {
      render(
        <LessonNotesProvider
          userId={1}
          lesson={mockLesson}
          enrollmentId="123"
          initialNotes={placedNotes}
        >
          <Publish />
          <NotesBar {...defaultProps} />
        </LessonNotesProvider>,
      );

      await screen.findByRole("heading", {
        name: "Text no longer in this lesson",
      });
      const headings = screen
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent);
      expect(headings).toEqual([
        "General",
        "In this lesson",
        "Text no longer in this lesson",
      ]);
      const noteIds = (name: string) =>
        Array.from(
          screen
            .getByRole("list", { name })
            .querySelectorAll<HTMLElement>("li[data-note-id]"),
        ).map((li) => li.dataset.noteId);
      expect(noteIds("General")).toEqual(["4", "1"]);
      expect(noteIds("In this lesson")).toEqual(["2"]);
      expect(noteIds("Text no longer in this lesson")).toEqual(["3"]);
    });

    it("shows an empty state whose New note button creates a general note and focuses it", async () => {
      (getNotesByAuthorizedUserAndLesson as jest.Mock).mockResolvedValue([
        { ...mockInitNotes[0], id: 9 },
      ]);
      renderBar([]);

      expect(screen.getByText("No notes yet")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "New note" }));

      await waitFor(() =>
        expect(
          screen.getByRole("heading", { name: "General" }),
        ).toBeInTheDocument(),
      );
      expect(createNote).toHaveBeenCalledWith(
        mockLesson,
        { id: "123" },
        expect.any(Number),
        1,
        undefined,
        undefined,
      );
      await waitFor(() =>
        expect(
          document.querySelector(
            '[data-note-id="9"] [data-testid="note-editor"]',
          ),
        ).toBeInTheDocument(),
      );
    });

    it("opens the note it is asked to focus, scrolls to it, types in it and clears", async () => {
      const scroll = jest.fn();
      Element.prototype.scrollIntoView = scroll;
      function Ask() {
        const { focusNote, setEditingId } = useLessonNoteActions();
        return (
          <button
            onClick={() => {
              setEditingId(2);
              focusNote(2);
            }}
          >
            ask
          </button>
        );
      }
      render(
        <LessonNotesProvider
          userId={1}
          lesson={mockLesson}
          enrollmentId="123"
          initialNotes={mockInitNotes}
        >
          <Ask />
          <NotesBar {...defaultProps} />
        </LessonNotesProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: "ask" }));

      const editor = await screen.findByTestId("note-editor");
      expect(editor.closest("[data-note-id]")).toHaveAttribute(
        "data-note-id",
        "2",
      );
      expect(scroll).toHaveBeenCalledWith({ block: "nearest" });
      await waitFor(() => expect(editor).toHaveFocus());
      // Cleared: a second ask for the same note scrolls again
      fireEvent.click(screen.getByRole("button", { name: "ask" }));
      await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
    });

    it("types in the note after the panel's own open focus when the panel was closed", async () => {
      function Closed() {
        const [open, setOpen] = useState(false);
        const { focusNote, setEditingId } = useLessonNoteActions();
        return (
          <>
            <button
              onClick={() => {
                setOpen(true);
                setEditingId(2);
                focusNote(2);
              }}
            >
              ask
            </button>
            <LessonSidePanel
              panel={open ? "notes" : null}
              onPanelChange={jest.fn()}
              onClose={() => setOpen(false)}
              hasNotes
              hasMentor={false}
              subtitle="Reading"
              toolbar={<button data-new-note-button>New note</button>}
            >
              <NotesBar {...defaultProps} />
            </LessonSidePanel>
          </>
        );
      }
      render(
        <MentorSlotProvider>
          <LessonNotesProvider
            userId={1}
            lesson={mockLesson}
            enrollmentId="123"
            initialNotes={mockInitNotes}
          >
            <Closed />
          </LessonNotesProvider>
        </MentorSlotProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: "ask" }));

      const editor = await screen.findByTestId("note-editor");
      await waitFor(() => expect(editor).toHaveFocus());
    });

    it("keeps one note in edit mode at a time", () => {
      renderBar();
      const edit = screen.getAllByRole("button", { name: "Edit" });

      fireEvent.click(edit[0]);
      expect(screen.getAllByTestId("note-editor")).toHaveLength(1);
      fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);

      expect(screen.getAllByTestId("note-editor")).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Done" })).toHaveLength(1);
    });

    it("announces a failed save in the live region", async () => {
      jest.spyOn(console, "error").mockImplementation();
      (updateNoteContent as jest.Mock).mockResolvedValue({ success: false });
      const { container } = renderBar();

      fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
      fireEvent.click(screen.getByTestId("note-editor"));
      fireEvent.click(screen.getByRole("button", { name: "Done" }));

      await waitFor(() =>
        expect(
          container.querySelector("[aria-live='polite']"),
        ).toHaveTextContent("Couldn't save note"),
      );
    });

    it("has no create popover or drag handle", () => {
      const { container } = renderBar();
      expect(
        screen.queryByText("Click anywhere to create a note"),
      ).not.toBeInTheDocument();
      expect(container.querySelector(".grip-handle")).toBeNull();
      expect(updateNotePosition).not.toHaveBeenCalled();
    });
  });

  describe("Deleted note row and Undo", () => {
    const deleteFirst = () =>
      fireEvent.click(screen.getAllByTestId("deleteNote")[0]);
    const advance = async (ms: number) => {
      await act(async () => {
        jest.advanceTimersByTime(ms);
      });
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("swaps the note for a focused Note deleted row without deleting yet", async () => {
      renderBar();

      deleteFirst();

      const undo = screen.getByRole("button", { name: "Undo" });
      expect(screen.getByText("Note deleted ·")).toBeInTheDocument();
      expect(undo).toHaveFocus();
      expect(screen.getAllByTestId("deleteNote")).toHaveLength(1);
      await advance(9_999);
      expect(deleteNote).not.toHaveBeenCalled();
    });

    it("announces the delete and the undo in an aria-live region", () => {
      const { container } = renderBar();
      const live = container.querySelector("[aria-live='polite']")!;

      deleteFirst();
      expect(live).toHaveTextContent("Note deleted");

      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(live).toHaveTextContent("Note restored");
    });

    it("Undo restores the note, moves focus into it and never sends the delete", async () => {
      renderBar();
      deleteFirst();

      fireEvent.click(screen.getByRole("button", { name: "Undo" }));

      expect(screen.getAllByTestId("deleteNote")).toHaveLength(2);
      expect(
        screen.getAllByTestId("deleteNote")[0].closest("[data-note-id]"),
      ).toContainElement(document.activeElement as HTMLElement);
      await advance(20_000);
      expect(deleteNote).not.toHaveBeenCalled();
    });
  });

  describe("Note Fetching", () => {
    it("renders initNotes without fetching on mount", () => {
      const { container } = renderBar();
      expect(container.querySelectorAll("[data-note-id]").length).toBe(2);
      expect(getNotesByAuthorizedUserAndLesson).not.toHaveBeenCalled();
    });
  });
});
