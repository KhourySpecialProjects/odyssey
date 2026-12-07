import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";
import { LessonSideTools } from "@/components/droplets/lessons/lesson-side-tools";
import {
  useLessonPanelStore,
  type LessonPanel,
} from "@/stores/lesson-panel-store";

const setExpanded = jest.fn();

function renderTools(
  props: Partial<React.ComponentProps<typeof LessonSideTools>> = {},
) {
  return render(
    <LessonSideTools
      panel={null}
      setExpanded={setExpanded}
      mentorAvailable={false}
      hasNotes={false}
      canHighlight={false}
      {...props}
    />,
  );
}

describe("LessonSideTools", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLessonPanelStore.getState().reset();
  });

  it.each([
    ["enrolled, Mentor on", true, true, true, ["Ask Mentor", "Notes", "Help"]],
    ["enrolled, Mentor off", false, true, true, ["Notes", "Help"]],
    ["author, not enrolled", false, false, true, ["Help"]],
    ["author, Mentor on", true, false, true, ["Ask Mentor", "Help"]],
    ["no access at all", false, false, false, []],
  ])(
    "%s shows the right buttons",
    (_name, mentorAvailable, hasNotes, canHighlight, shown) => {
      renderTools({ mentorAvailable, hasNotes, canHighlight });
      const names = {
        "Ask Mentor": screen.queryByRole("button", { name: "Ask Mentor" }),
        Notes: screen.queryByRole("button", { name: /Notes Bar/ }),
        Help: screen.queryByRole("button", { name: "Highlighting help" }),
      };
      Object.entries(names).forEach(([key, el]) =>
        shown.includes(key)
          ? expect(el).toBeInTheDocument()
          : expect(el).not.toBeInTheDocument(),
      );
    },
  );

  it("keeps the ids the panel returns focus to", () => {
    renderTools({ mentorAvailable: true, hasNotes: true });
    expect(screen.getByRole("button", { name: "Ask Mentor" })).toHaveAttribute(
      "id",
      "ask-mentor-button",
    );
    expect(screen.getByRole("button", { name: /Notes Bar/ })).toHaveAttribute(
      "id",
      "notes-panel-button",
    );
  });

  it("keeps the New pill out of Ask Mentor's accessible name", () => {
    renderTools({ mentorAvailable: true });
    const button = screen.getByRole("button", { name: "Ask Mentor" });
    expect(button).toHaveTextContent("New");
  });

  it.each<[LessonPanel, string, string]>([
    [null, "false", "false"],
    ["mentor", "true", "false"],
    ["notes", "false", "true"],
  ])("panel %s sets the pressed states", (panel, mentor, notes) => {
    renderTools({ panel, mentorAvailable: true, hasNotes: true });
    expect(screen.getByRole("button", { name: "Ask Mentor" })).toHaveAttribute(
      "aria-pressed",
      mentor,
    );
    expect(screen.getByRole("button", { name: /Notes Bar/ })).toHaveAttribute(
      "aria-pressed",
      notes,
    );
  });

  it("only points aria-controls at the panel while its tab is open", () => {
    const { unmount } = renderTools({ mentorAvailable: true, hasNotes: true });
    expect(
      screen.getByRole("button", { name: "Ask Mentor" }),
    ).not.toHaveAttribute("aria-controls");
    unmount();
    renderTools({ panel: "mentor", mentorAvailable: true, hasNotes: true });
    expect(screen.getByRole("button", { name: "Ask Mentor" })).toHaveAttribute(
      "aria-controls",
      "lesson-side-panel",
    );
  });

  describe("pressing", () => {
    it("Ask Mentor opens Mentor, and closes it when open", async () => {
      const { rerender } = renderTools({ mentorAvailable: true });
      await userEvent.click(screen.getByRole("button", { name: "Ask Mentor" }));
      expect(useLessonPanelStore.getState().panel).toBe("mentor");

      rerender(
        <LessonSideTools
          panel="mentor"
          setExpanded={setExpanded}
          mentorAvailable
          hasNotes={false}
          canHighlight={false}
        />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Ask Mentor" }));
      expect(useLessonPanelStore.getState().panel).toBeNull();
    });

    it("Ask Mentor switches from Notes to Mentor", async () => {
      act(() => useLessonPanelStore.getState().setPanel("notes"));
      renderTools({ panel: "notes", mentorAvailable: true, hasNotes: true });
      await userEvent.click(screen.getByRole("button", { name: "Ask Mentor" }));
      expect(useLessonPanelStore.getState().panel).toBe("mentor");
    });

    it("Ask Mentor closing Mentor waits for the slide-out before ending the chat", async () => {
      act(() => useLessonPanelStore.getState().openMentor());
      renderTools({ panel: "mentor", mentorAvailable: true });
      await userEvent.click(screen.getByRole("button", { name: "Ask Mentor" }));
      expect(useLessonPanelStore.getState()).toMatchObject({
        panel: null,
        mentorKept: true,
        mentorClosing: true,
      });
    });

    it("pressing Ask Mentor while Notes is open counts as an open: it asks the panel to move focus", async () => {
      act(() => useLessonPanelStore.getState().setPanel("notes"));
      const before = useLessonPanelStore.getState().switchFocus;
      renderTools({ panel: "notes", mentorAvailable: true, hasNotes: true });
      await userEvent.click(screen.getByRole("button", { name: "Ask Mentor" }));
      expect(useLessonPanelStore.getState().switchFocus).toBe(before + 1);
    });

    it("pressing Notes while Mentor is open counts as an open and keeps the conversation", async () => {
      act(() => useLessonPanelStore.getState().openMentor());
      const store = useLessonPanelStore.getState;
      // The wrapper's setExpanded is setPanel plus the remembered choice
      setExpanded.mockImplementation((open: boolean) =>
        store().setPanel(open ? "notes" : null),
      );
      const before = store().switchFocus;
      renderTools({ panel: "mentor", mentorAvailable: true, hasNotes: true });
      await userEvent.click(screen.getByRole("button", { name: /Notes Bar/ }));
      expect(store()).toMatchObject({ panel: "notes", mentorKept: true });
      expect(store().switchFocus).toBe(before + 1);
    });

    it("Notes opens the panel, switches from Mentor, and closes when open", async () => {
      const { rerender } = renderTools({ hasNotes: true });
      await userEvent.click(screen.getByRole("button", { name: /Notes Bar/ }));
      expect(setExpanded).toHaveBeenLastCalledWith(true);

      rerender(
        <LessonSideTools
          panel="mentor"
          setExpanded={setExpanded}
          mentorAvailable
          hasNotes
          canHighlight={false}
        />,
      );
      await userEvent.click(screen.getByRole("button", { name: /Notes Bar/ }));
      expect(setExpanded).toHaveBeenLastCalledWith(true);

      rerender(
        <LessonSideTools
          panel="notes"
          setExpanded={setExpanded}
          mentorAvailable
          hasNotes
          canHighlight={false}
        />,
      );
      await userEvent.click(screen.getByRole("button", { name: /Notes Bar/ }));
      expect(setExpanded).toHaveBeenLastCalledWith(false);
    });
  });

  describe("highlight mode", () => {
    const setMode = (on: boolean) =>
      act(() => useHighlightModeStore.setState({ on, color: "#86efac" }));
    afterEach(() => setMode(false));

    it("shows a dot and names the mode on the Notes button while it's on", () => {
      setMode(true);
      renderTools({
        hasNotes: true,
        canHighlight: true,
        highlightMode: true,
      });
      const notes = screen.getByRole("button", { name: /Notes Bar/ });
      expect(notes).toHaveAccessibleName(/Highlight mode on, Green/);
      expect(screen.getByTestId("highlight-mode-dot")).toHaveStyle({
        backgroundColor: "#86efac",
      });
    });

    it.each([
      ["off", false, true],
      ["on but an author or not enrolled", true, false],
    ])("has no dot when %s", (_n, on, highlightMode) => {
      setMode(on);
      renderTools({ hasNotes: true, canHighlight: true, highlightMode });
      expect(screen.queryByTestId("highlight-mode-dot")).toBeNull();
      expect(
        screen.getByRole("button", { name: /Notes Bar/ }),
      ).not.toHaveAccessibleName(/Highlight mode/);
    });

    it("explains the mode and the Alt bypass in Help", async () => {
      renderTools({ canHighlight: true });
      await userEvent.click(
        screen.getByRole("button", { name: "Highlighting help" }),
      );
      expect(
        screen.getByText(/Hold Alt\/Option to select without highlighting/),
      ).toBeVisible();
    });
  });

  describe("Help", () => {
    it("opens by click and shows the instructions", async () => {
      renderTools({ canHighlight: true });
      expect(
        screen.queryByText("Highlighting Instructions:"),
      ).not.toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Highlighting help" }),
      );
      expect(screen.getByText("Highlighting Instructions:")).toBeVisible();
      expect(screen.getByText(/Select any text/)).toBeInTheDocument();
      expect(screen.getByText(/Pick a color/)).toBeInTheDocument();
    });

    it("opens with Enter, and Esc closes it and returns focus to Help", async () => {
      renderTools({ canHighlight: true });
      const help = screen.getByRole("button", { name: "Highlighting help" });
      help.focus();
      await userEvent.keyboard("{Enter}");
      expect(screen.getByText("Highlighting Instructions:")).toBeVisible();

      await userEvent.keyboard("{Escape}");
      expect(
        screen.queryByText("Highlighting Instructions:"),
      ).not.toBeInTheDocument();
      expect(help).toHaveFocus();
    });

    it("closes on an outside click", async () => {
      renderTools({ canHighlight: true });
      await userEvent.click(
        screen.getByRole("button", { name: "Highlighting help" }),
      );
      await userEvent.click(document.body);
      expect(
        screen.queryByText("Highlighting Instructions:"),
      ).not.toBeInTheDocument();
    });
  });

  describe("position", () => {
    it("sits at the page edge while the panel is closed", () => {
      const { baseElement } = renderTools({ canHighlight: true });
      expect(baseElement.querySelector(".right-5")).toBeInTheDocument();
      expect(
        baseElement.querySelector(".sm\\:right-\\[392px\\]"),
      ).not.toBeInTheDocument();
    });

    it.each<LessonPanel>(["notes", "mentor"])(
      "moves beside the panel when %s is open",
      (panel) => {
        const { baseElement } = renderTools({ panel, canHighlight: true });
        expect(
          baseElement.querySelector(".sm\\:right-\\[392px\\]"),
        ).toBeInTheDocument();
      },
    );
  });
});
