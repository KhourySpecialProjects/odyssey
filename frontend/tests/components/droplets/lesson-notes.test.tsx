import { useState } from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import {
  LessonNotesProvider,
  useLessonNotes,
  useLessonNoteActions,
  UNDO_WINDOW_MS,
} from "@/components/droplets/lessons/note-taking/lesson-notes";
import {
  createNote,
  deleteNote,
  getNotesByAuthorizedUserAndLesson,
} from "@/lib/requests/notes";
import { Highlight, Lesson, Note } from "@/types";

jest.mock("@/lib/requests/notes");

const lesson = { id: 1, slug: "test-lesson" } as Lesson;
const note = (id: number) => ({ id, content: `n${id}`, positionY: id }) as Note;
const initial = [note(1), note(2)];

const renders = { actions: 0, state: 0 };
let actionsApi: ReturnType<typeof useLessonNoteActions>;
function ActionsOnly() {
  actionsApi = useLessonNoteActions();
  renders.actions++;
  return null;
}
function StateReader() {
  useLessonNotes();
  renders.state++;
  return null;
}

let created: number | null | undefined;
function Consumer() {
  const n = useLessonNotes();
  return (
    <div>
      <ul>
        {n.notes.map((x) => (
          <li key={x.id}>
            {x.content}
            {n.pendingIds.includes(x.id) && " (pending)"}
          </li>
        ))}
      </ul>
      <span data-testid="live">{n.announcement}</span>
      <button onClick={() => n.remove(1)}>remove</button>
      <button onClick={() => n.undo(1)}>undo</button>
      <button
        onClick={async () => {
          created = await n.create({ positionY: 5, content: "x" });
        }}
      >
        create
      </button>
    </div>
  );
}

const renderProvider = (initialNotes: Note[] = initial) =>
  render(
    <LessonNotesProvider
      userId={7}
      lesson={lesson}
      enrollmentId="5"
      initialNotes={initialNotes}
    >
      <Consumer />
      <ActionsOnly />
      <StateReader />
    </LessonNotesProvider>,
  );
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe("LessonNotesProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    created = undefined;
    renders.actions = renders.state = 0;
    jest.mocked(deleteNote).mockResolvedValue({ ok: true } as never);
    jest.mocked(getNotesByAuthorizedUserAndLesson).mockResolvedValue(initial);
  });
  afterEach(() => jest.useRealTimers());

  it("starts from the lesson page's notes without fetching", () => {
    renderProvider();
    expect(screen.getByText("n1")).toBeInTheDocument();
    expect(getNotesByAuthorizedUserAndLesson).not.toHaveBeenCalled();
  });

  it("create returns the new id and the refetched note appears", async () => {
    jest.mocked(createNote).mockResolvedValue({ success: true, id: 9 });
    jest
      .mocked(getNotesByAuthorizedUserAndLesson)
      .mockResolvedValue([...initial, note(9)]);
    renderProvider();

    click("create");
    await advance(0);

    expect(created).toBe(9);
    expect(createNote).toHaveBeenCalledWith(
      lesson,
      { id: "5" },
      5,
      7,
      undefined,
      "x",
    );
    expect(screen.getByText("n9")).toBeInTheDocument();
  });

  it("create returns null and doesn't refetch when it fails", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation();
    jest.mocked(createNote).mockResolvedValue({ success: false, error: "no" });
    renderProvider();

    click("create");
    await advance(0);

    expect(created).toBeNull();
    expect(getNotesByAuthorizedUserAndLesson).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("holds a delete for the undo window, then sends it once", async () => {
    renderProvider();
    click("remove");

    expect(screen.getByText("n1 (pending)")).toBeInTheDocument();
    expect(screen.getByTestId("live")).toHaveTextContent("Note deleted");
    await advance(UNDO_WINDOW_MS - 1);
    expect(deleteNote).not.toHaveBeenCalled();

    await advance(1);
    expect(deleteNote).toHaveBeenCalledTimes(1);
    expect(deleteNote).toHaveBeenCalledWith(1, 7);
    expect(screen.queryByText(/n1/)).not.toBeInTheDocument();
  });

  it("undo cancels the delete", async () => {
    renderProvider();
    click("remove");
    click("undo");

    expect(screen.getByText("n1")).toBeInTheDocument();
    expect(screen.getByTestId("live")).toHaveTextContent("Note restored");
    await advance(UNDO_WINDOW_MS * 2);
    expect(deleteNote).not.toHaveBeenCalled();
  });

  it("flushes pending deletes once across pagehide and unmount", () => {
    const view = renderProvider();
    click("remove");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    view.unmount();
    expect(deleteNote).toHaveBeenCalledTimes(1);
    expect(deleteNote).toHaveBeenCalledWith(1, 7);
  });

  it("flushes a pending delete on unmount alone", () => {
    renderProvider().unmount();
    expect(deleteNote).not.toHaveBeenCalled();
    const view = renderProvider();
    click("remove");
    view.unmount();
    expect(deleteNote).toHaveBeenCalledWith(1, 7);
  });

  it("undoing one of two pending deletes sends only the other", async () => {
    renderProvider();
    act(() => {
      actionsApi.remove(1);
      actionsApi.remove(2);
      actionsApi.undo(1);
    });
    await advance(UNDO_WINDOW_MS);
    expect(deleteNote).toHaveBeenCalledTimes(1);
    expect(deleteNote).toHaveBeenCalledWith(2, 7);
  });

  it("create forwards the highlight to createNote", async () => {
    jest.mocked(createNote).mockResolvedValue({ success: true, id: 3 });
    const highlight = { id: 4, text: "hi" } as Highlight;
    renderProvider();
    await act(async () => {
      await actionsApi.create({ positionY: 5, highlight });
    });
    expect(createNote).toHaveBeenCalledWith(
      lesson,
      { id: "5" },
      5,
      7,
      highlight,
      undefined,
    );
  });

  it("finds the note linked to a highlight", () => {
    const linked = { ...note(3), highlight: { id: 50 } } as Note;
    renderProvider([note(1), linked]);
    expect(actionsApi.noteIdForHighlight(50)).toBe(3);
    expect(actionsApi.noteIdForHighlight(51)).toBeNull();
  });

  it("keeps actions-only consumers out of state re-renders", async () => {
    renderProvider();
    const base = { ...renders };
    act(() => actionsApi.setNotes([note(1)]));
    act(() => actionsApi.setPlacement({ placed: [], regions: [] }));
    act(() => actionsApi.setEditingId(1));
    act(() => actionsApi.setNoteContent(1, "x"));
    act(() => actionsApi.announce("hi"));
    act(() => actionsApi.focusNote(1));
    expect(actionsApi.noteIdForHighlight(5)).toBeNull();
    click("remove");
    click("undo");
    expect(renders.actions).toBe(base.actions);
    expect(renders.state).toBeGreaterThan(base.state);
  });

  it.each([
    [
      "is refused",
      () => jest.mocked(deleteNote).mockResolvedValue({ ok: false } as never),
    ],
    ["throws", () => jest.mocked(deleteNote).mockRejectedValue(new Error("x"))],
  ])(
    "brings the note back from the server when the delete %s",
    async (_, arrange) => {
      const spy = jest.spyOn(console, "error").mockImplementation();
      arrange();
      renderProvider();
      click("remove");

      await advance(UNDO_WINDOW_MS);

      expect(getNotesByAuthorizedUserAndLesson).toHaveBeenCalledWith(
        7,
        "test-lesson",
      );
      expect(screen.getByText("n1")).toBeInTheDocument();
      spy.mockRestore();
    },
  );

  it("keeps a pending delete while the panel unmounts and mounts again", async () => {
    function Toggle() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(!open)}>toggle</button>
          {open && <Consumer />}
        </>
      );
    }
    render(
      <LessonNotesProvider
        userId={7}
        lesson={lesson}
        enrollmentId="5"
        initialNotes={initial}
      >
        <Toggle />
      </LessonNotesProvider>,
    );
    click("remove");
    click("toggle");
    expect(screen.queryByText(/n1/)).not.toBeInTheDocument();
    await advance(UNDO_WINDOW_MS - 1);
    expect(deleteNote).not.toHaveBeenCalled();

    click("toggle");
    expect(screen.getByText("n1 (pending)")).toBeInTheDocument();
    await advance(1);
    expect(deleteNote).toHaveBeenCalledTimes(1);
  });
});
