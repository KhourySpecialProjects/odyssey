import { useState } from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import {
  LessonNotesProvider,
  useLessonNotes,
  UNDO_WINDOW_MS,
} from "@/components/droplets/lessons/note-taking/lesson-notes";
import {
  createNote,
  deleteNote,
  getNotesByAuthorizedUserAndLesson,
} from "@/lib/requests/notes";
import { Lesson, Note } from "@/types";

jest.mock("@/lib/requests/notes");

const lesson = { id: 1, slug: "test-lesson" } as Lesson;
const note = (id: number) => ({ id, content: `n${id}`, positionY: id }) as Note;
const initial = [note(1), note(2)];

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

const renderProvider = () =>
  render(
    <LessonNotesProvider
      userId={7}
      lesson={lesson}
      enrollmentId="5"
      initialNotes={initial}
    >
      <Consumer />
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

  it("flushes pending deletes on unmount and on pagehide", () => {
    const first = renderProvider();
    click("remove");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(deleteNote).toHaveBeenCalledTimes(1);

    first.unmount();
    jest.clearAllMocks();
    const second = renderProvider();
    click("remove");
    second.unmount();
    expect(deleteNote).toHaveBeenCalledWith(1, 7);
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
