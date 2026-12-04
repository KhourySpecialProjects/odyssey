import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DropletLessonWrapper } from "@/components/droplets/lessons/droplet-lesson-wrapper";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";
import type { AuthorizedUser, Droplet, Lesson, Note } from "@/types";

// MentorPanel is NOT mocked here: these tests run the real wrapper, shell and
// lazy chunk together.
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <p>{children}</p>,
}));
jest.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: jest.fn(() => true),
}));
jest.mock("@/lib/requests/notes", () => ({
  getNotesByAuthorizedUserAndLesson: jest.fn(),
}));
jest.mock("@/lib/requests/mentor-chats", () => ({
  listMentorChats: jest.fn().mockResolvedValue({ ok: true, data: [] }),
  getMentorChat: jest.fn(),
  deleteMentorChat: jest.fn(),
}));
jest.mock("@/lib/requests/mentor-feedback", () => ({
  saveMentorFeedback: jest.fn(),
}));
jest.mock("@/lib/requests/enrollment", () => ({ getEnrollByID: jest.fn() }));
jest.mock("@/components/droplets/footer", () => ({
  __esModule: true,
  default: () => null,
}));
// The renderer is replaced by the real button column, wired as the renderer wires it
jest.mock("@/components/droplets/lessons/lesson-renderer", () => ({
  LessonRenderer: ({
    setExpanded,
  }: {
    setExpanded: (open: boolean) => void;
  }) => {
    const {
      useLessonPanelStore: useStore,
      useOwnedPanel: useOwned,
    } = require("@/stores/lesson-panel-store");
    const {
      LessonSideTools: Tools,
    } = require("@/components/droplets/lessons/lesson-side-tools");
    return (
      <Tools
        panel={useOwned(1)}
        setExpanded={setExpanded}
        mentorAvailable={useStore(
          (s: { mentorAvailable: boolean }) => s.mentorAvailable,
        )}
        hasNotes
        canHighlight={false}
      />
    );
  },
}));
jest.mock("@/components/droplets/lessons/note-taking/notes-bar", () => ({
  NotesBar: () => <div data-testid="notes-bar" />,
}));

const droplet = { id: 1, lessons: [{ id: 1, orderIndex: 1 }] } as Droplet;
const lesson = { id: 1, slug: "l", name: "Joins" } as Lesson;
const store = () => useLessonPanelStore.getState();
const composer = () => screen.findByRole("textbox", { name: /ask about/i });
const tab = (name: string | RegExp) => screen.getByRole("tab", { name });

function renderLesson() {
  return render(
    <>
      <DropletLessonWrapper
        lesson={lesson}
        droplet={droplet}
        enrollmentId="5"
        completedLessonIds={[]}
        author={false}
        authUser={{ id: 1 } as AuthorizedUser}
        userId={1}
        mentor
        initialNotes={[] as Note[]}
        initialHighlights={[]}
      />
    </>,
  );
}

afterEach(() => act(() => useHighlightModeStore.setState({ on: false })));

beforeEach(async () => {
  // A previous test's closing focus timer would otherwise steal this one's focus
  await new Promise((r) => setTimeout(r, 10));
  localStorage.clear();
  localStorage.setItem("mentor-notice-v3", "1");
  store().reset();
  global.fetch = jest.fn() as unknown as typeof fetch;
});

describe("DropletLessonWrapper with the real Mentor panel", () => {
  // Keep this first: later tests find the lazy chunk already loaded
  it("first Ask Mentor focuses the composer after the panel chunk loads", async () => {
    renderLesson();

    await userEvent.click(screen.getByRole("button", { name: /Ask Mentor/ }));

    expect(await composer()).toHaveFocus();
  });

  it("shows the composer when Mentor is reached from the tab list", async () => {
    renderLesson();
    act(() => store().setPanel("notes"));

    await userEvent.click(tab("Mentor"));
    expect(await composer()).toBeVisible();
    // The tab list is not a button press: focus stays on the tab
    expect(tab("Mentor")).toHaveFocus();

    // Close Mentor, then Notes, then the Mentor tab again
    await userEvent.click(screen.getByRole("button", { name: "Close Mentor" }));
    await waitFor(() => expect(store().mentorKept).toBe(false));
    act(() => store().setPanel("notes"));
    await userEvent.click(tab("Mentor"));
    expect(await composer()).toBeVisible();
  });

  it("leaves highlight mode on when the panel moves to Mentor and back", async () => {
    renderLesson();
    act(() => store().setPanel("notes"));
    await userEvent.click(
      screen.getByRole("switch", { name: "Highlight mode" }),
    );

    await userEvent.click(tab("Mentor"));
    expect(await composer()).toBeVisible();
    expect(useHighlightModeStore.getState().on).toBe(true);

    await userEvent.click(tab(/Notes/));
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("the arrow keys in the tab list reach a working Mentor tab", async () => {
    renderLesson();
    act(() => store().setPanel("notes"));

    tab(/Notes/).focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(await composer()).toBeVisible();
    expect(tab("Mentor")).toHaveFocus();
  });

  it("Close Mentor ends the conversation", async () => {
    renderLesson();
    await userEvent.click(screen.getByRole("button", { name: /Ask Mentor/ }));
    await userEvent.type(await composer(), "draft");
    expect(store().mentorKept).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Close Mentor" }));

    await waitFor(() => expect(store().mentorKept).toBe(false));
    expect(screen.queryByRole("textbox", { name: /ask about/i })).toBeNull();
    // Reopening starts from an empty draft
    await userEvent.click(screen.getByRole("button", { name: /Ask Mentor/ }));
    expect(await composer()).toHaveValue("");
  });

  it.each([
    [
      "the panel's Close Mentor button",
      () => screen.getByRole("button", { name: "Close Mentor" }),
    ],
    [
      "the Ask Mentor button",
      () => screen.getByRole("button", { name: /Ask Mentor/ }),
    ],
  ])(
    "keeps the Mentor view mounted while the panel slides out, then ends the conversation (%s)",
    async (_n, closer) => {
      renderLesson();
      // Make the closed state animate, as the real slide-out does
      const real = window.getComputedStyle;
      const spy = jest
        .spyOn(window, "getComputedStyle")
        .mockImplementation((el, pseudo) => {
          const style = real(el, pseudo);
          const live = Object.create(style, {
            animationName: {
              get: () =>
                (el as HTMLElement).dataset?.state === "closed"
                  ? "slide-out"
                  : "none",
            },
          });
          return live as CSSStyleDeclaration;
        });
      await userEvent.click(screen.getByRole("button", { name: /Ask Mentor/ }));
      await composer();
      try {
        await userEvent.click(closer());

        const panel = screen.getByTestId("notes-panel");
        expect(panel).toHaveAttribute("data-state", "closed");
        expect(
          screen.getByRole("textbox", { name: /ask about/i }),
        ).toBeVisible();
        expect(store().mentorKept).toBe(true);

        act(() => {
          panel.dispatchEvent(
            Object.assign(new Event("animationend", { bubbles: true }), {
              animationName: "slide-out",
            }),
          );
        });
        await waitFor(() => expect(store().mentorKept).toBe(false));
        expect(
          screen.queryByRole("textbox", { name: /ask about/i }),
        ).toBeNull();
      } finally {
        spy.mockRestore();
      }
    },
  );

  it("pressing Ask Mentor while Notes is open switches tabs and moves focus in", async () => {
    renderLesson();
    act(() => store().setPanel("notes"));
    await screen.findByTestId("notes-bar");

    await userEvent.click(screen.getByRole("button", { name: /Ask Mentor/ }));

    expect(await composer()).toHaveFocus();
    expect(store().panel).toBe("mentor");
  });

  it("pressing the Notes toggle while Mentor is open switches tabs and moves focus in", async () => {
    renderLesson();
    await userEvent.click(screen.getByRole("button", { name: /Ask Mentor/ }));
    await composer();

    await userEvent.click(screen.getByRole("button", { name: /Notes Bar/ }));

    expect(store().panel).toBe("notes");
    expect(
      await screen.findByRole("button", { name: "New note" }),
    ).toHaveFocus();
    expect(store().mentorKept).toBe(true);
  });
});
