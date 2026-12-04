import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import Block from "@/components/droplets/lessons/generic-block-renderer";
import { HighlightLayer } from "@/components/droplets/lessons/highlight-layer";
import { MULTI_CLICK_DELAY_MS, SELECTION_DELAY_MS } from "@/lib/selection";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";
import type { Highlight, HighlightColor } from "@/types";

const sqlBlock = { id: 1, content: "<p>Learn SQL today</p>" };
const GREEN = "#86efac";
const onHighlight = jest.fn();
const onDelete = jest.fn();
const onNote = jest.fn();
const onExplain = jest.fn();
const onMove = jest.fn();

const saved = (id: number, start: number, end: number, color = "#fff300") =>
  ({ id, text: "", color, blockId: 1, position: { start, end } }) as Highlight;

const ui = (props: Partial<React.ComponentProps<typeof HighlightLayer>>) => (
  <HighlightLayer
    highlights={[]}
    canHighlight
    onHighlight={onHighlight}
    onRecolorHighlight={jest.fn()}
    onDeleteHighlight={onDelete}
    onNote={onNote}
    onExplain={onExplain}
    {...props}
  >
    <Block block={sqlBlock} />
  </HighlightLayer>
);
function layer(
  props: Partial<React.ComponentProps<typeof HighlightLayer>> = {},
) {
  const view = render(ui(props));
  return Object.assign(view.container, {
    update: (next: typeof props) => view.rerender(ui(next)),
  });
}

/** The text node and offset where `offset` characters of the block's text fall */
function at(container: HTMLElement, offset: number): [Text, number] {
  const walker = document.createTreeWalker(
    container.querySelector(".prose")!,
    NodeFilter.SHOW_TEXT,
  );
  let left = offset;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (left <= node.data.length) return [node, left];
    left -= node.data.length;
  }
  throw new Error("offset out of range");
}

/** Selects characters `from`..`to` of "Learn SQL today" (only selectionchange fires) */
function select(container: HTMLElement, from: number, to: number) {
  const range = new Range();
  range.setStart(...at(container, from));
  range.setEnd(...at(container, to));
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  act(() => void document.dispatchEvent(new Event("selectionchange")));
}
const SQL: [number, number] = [6, 9];

const tick = async (ms: number) =>
  act(async () => void jest.advanceTimersByTime(ms));
const press = (container: HTMLElement, init: PointerEventInit = {}) =>
  fireEvent.pointerDown(container.querySelector(".prose")!, {
    pointerType: "mouse",
    ...init,
  });
const release = (init: PointerEventInit = {}) =>
  fireEvent.pointerUp(document, { pointerType: "mouse", ...init });
/** A finished mouse selection: press, select, release, wait for the multi-click window */
async function drag(container: HTMLElement, [from, to] = SQL, alt = false) {
  press(container);
  select(container, from, to);
  release({ altKey: alt });
  await tick(MULTI_CLICK_DELAY_MS);
}

/** A parent that saves like LessonRenderer: draws a temp highlight at once, swaps in the saved id on `gate` */
let gate: { promise: Promise<void>; resolve: () => void };
const newGate = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  gate = { promise, resolve };
};
function SavingParent() {
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const save = async (requests: { draft: object }[]) => {
    const temps = requests.map(
      ({ draft }, i) => ({ ...draft, id: -1 - i }) as Highlight,
    );
    setHighlights((prev) => [...prev, ...temps]);
    await gate.promise;
    const done = temps.map((t, i) => ({ ...t, id: 200 + i }));
    setHighlights((prev) => prev.map((h) => done[-1 - h.id!] ?? h));
    return done;
  };
  return ui({ highlights, onHighlight: save as never });
}
const resolveSave = () => act(async () => void gate.resolve());

const setMode = (on: boolean, color: HighlightColor = GREEN) =>
  act(() => void useHighlightModeStore.setState({ on, color }));
const toolbar = () => screen.queryByRole("toolbar");

const originalPointerEvent = window.PointerEvent;
const originalRect = Range.prototype.getBoundingClientRect;
beforeAll(() => {
  // jsdom has no PointerEvent, so pointerType would be dropped
  window.PointerEvent = class extends MouseEvent {
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? "";
    }
  } as typeof PointerEvent;
  Range.prototype.getBoundingClientRect = () =>
    ({ top: 140, bottom: 160, left: 50, width: 100 }) as DOMRect;
});
afterAll(() => {
  window.PointerEvent = originalPointerEvent;
  Range.prototype.getBoundingClientRect = originalRect;
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.getSelection()?.removeAllRanges();
  onHighlight.mockImplementation(async (requests: unknown[]) =>
    requests.map((_, i) => ({ id: 100 + i })),
  );
  setMode(false);
});
afterEach(() => jest.useRealTimers());

describe("HighlightLayer", () => {
  describe("selection preview", () => {
    it.each<[HighlightColor, string]>([
      ["#86efac", "#86efac"],
      ["#fff300", "#fef08a"],
    ])("tints the root in %s while the mode is on", (color, shown) => {
      setMode(true, color);
      const root = layer().firstElementChild as HTMLElement;
      expect(root).toHaveAttribute("data-highlight-mode", color);
      expect(root).toHaveClass("mode-selection");
      expect(root.style.getPropertyValue("--mode-selection")).toBe(shown);
    });

    it.each([
      ["the mode is off", true, false],
      ["highlighting isn't allowed", false, true],
    ])("leaves the root plain when %s", (_n, canHighlight, on) => {
      setMode(on, "#86efac");
      const root = layer({ canHighlight }).firstElementChild as HTMLElement;
      expect(root).not.toHaveAttribute("data-highlight-mode");
      expect(root).not.toHaveClass("mode-selection");
    });
  });

  describe("auto-highlight while the mode is on", () => {
    beforeEach(() => setMode(true));

    it("saves a finished mouse selection in the mode colour and opens the Undo toolbar", async () => {
      const container = layer();
      await drag(container);

      expect(onHighlight).toHaveBeenCalledTimes(1);
      expect(onHighlight).toHaveBeenCalledWith(
        [
          {
            draft: expect.objectContaining({
              text: "SQL",
              color: GREEN,
              position: { start: 6, end: 9 },
            }),
          },
        ],
        { silent: true },
      );
      expect(toolbar()).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Undo highlight" }),
      ).toBeVisible();
      expect(window.getSelection()?.isCollapsed).toBe(true);
      expect(screen.getByText("Highlighted in Green")).toBeInTheDocument();
      // Opens without taking focus
      expect(toolbar()).not.toContainElement(
        document.activeElement as HTMLElement,
      );
    });

    it("does nothing while the pointer is still down, then saves on release", async () => {
      const container = layer();
      press(container);
      select(container, ...SQL);
      await tick(SELECTION_DELAY_MS * 3);
      expect(toolbar()).not.toBeInTheDocument();
      expect(onHighlight).not.toHaveBeenCalled();

      release();
      await tick(MULTI_CLICK_DELAY_MS);
      expect(onHighlight).toHaveBeenCalledTimes(1);
    });

    it("saves once for a double click", async () => {
      const container = layer();
      press(container);
      select(container, ...SQL);
      release();
      await tick(100);
      press(container);
      release();
      await tick(MULTI_CLICK_DELAY_MS);
      expect(onHighlight).toHaveBeenCalledTimes(1);
    });

    it.each(["ArrowRight", "End"])(
      "saves when Shift is released after Shift+%s",
      async (key) => {
        const container = layer();
        fireEvent.keyDown(document, { key, shiftKey: true });
        select(container, ...SQL);
        await tick(SELECTION_DELAY_MS * 2);
        expect(onHighlight).not.toHaveBeenCalled();
        expect(toolbar()).not.toBeInTheDocument();

        fireEvent.keyUp(document, { key: "Shift" });
        await tick(0);
        expect(onHighlight).toHaveBeenCalledTimes(1);
      },
    );

    it("ignores Ctrl+A and saves nothing, leaving today's toolbar", async () => {
      const container = layer();
      fireEvent.keyDown(document, { key: "a", ctrlKey: true });
      select(container, 0, 15);
      await tick(SELECTION_DELAY_MS);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Highlight Green" }),
      ).toHaveAttribute("aria-pressed", "true");
    });

    it("holding Alt opens today's toolbar with the colour preselected and saves nothing", async () => {
      const container = layer();
      await drag(container, SQL, true);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Highlight Green" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(
        screen.queryByRole("button", { name: "Undo highlight" }),
      ).toBeNull();
    });

    it("a click on a fallback toolbar's Explain doesn't save the selection", async () => {
      const container = layer();
      await drag(container, SQL, true);
      const explain = screen.getByRole("button", {
        name: "Explain with Mentor",
      });
      fireEvent.pointerDown(explain, { pointerType: "mouse" });
      release();
      await tick(MULTI_CLICK_DELAY_MS);
      expect(onHighlight).not.toHaveBeenCalled();
    });

    it("opens the toolbar for a selection made without the pointer or keys (screen reader)", async () => {
      const container = layer();
      select(container, ...SQL);
      await tick(SELECTION_DELAY_MS);
      expect(toolbar()).toBeInTheDocument();
      expect(onHighlight).not.toHaveBeenCalled();
    });

    it("an exact match of a saved highlight offers recolour and remove, saving nothing", async () => {
      const container = layer({ highlights: [saved(7, 6, 9, "#f9a8d4")] });
      await drag(container);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Remove highlight" }),
      ).toBeVisible();
    });

    it("a selection that would merge falls back to today's toolbar", async () => {
      const container = layer({ highlights: [saved(7, 6, 9)] });
      await drag(container, [8, 12]);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(toolbar()).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Undo highlight" }),
      ).toBeNull();
    });

    it("the same colour inside a highlight falls back, another colour saves on top", async () => {
      const container = layer({ highlights: [saved(7, 0, 15, GREEN)] });
      await drag(container);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(toolbar()).toBeInTheDocument();

      setMode(true, "#93c5fd");
      await drag(container);
      expect(onHighlight).toHaveBeenCalledTimes(1);
    });

    it("pauses while a highlight is being moved", async () => {
      const container = layer({ onMoveHighlight: onMove });
      await drag(container);
      expect(onHighlight).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Move highlight here" }),
      );
      expect(onMove).toHaveBeenCalledWith(
        expect.objectContaining({
          text: "SQL",
          position: { start: 6, end: 9 },
        }),
      );
    });

    it("Undo deletes the highlights just made", async () => {
      const container = layer();
      await drag(container);
      fireEvent.click(screen.getByRole("button", { name: "Undo highlight" }));
      expect(onDelete).toHaveBeenCalledWith([100]);
      expect(toolbar()).not.toBeInTheDocument();
    });

    it("Explain from the post-save toolbar sends the text", async () => {
      const container = layer();
      await drag(container);
      container.update({ highlights: [saved(100, 6, 9, GREEN)] });
      fireEvent.click(
        screen.getByRole("button", { name: "Explain with Mentor" }),
      );
      expect(onExplain).toHaveBeenCalledWith("SQL");
    });

    it("Note from the post-save toolbar links the saved highlight", async () => {
      const container = layer();
      await drag(container);
      container.update({ highlights: [saved(100, 6, 9, GREEN)] });
      fireEvent.click(screen.getByRole("button", { name: "Add note" }));
      expect(onNote).toHaveBeenCalledWith(
        expect.any(Number),
        expect.objectContaining({ id: 100 }),
      );
    });

    describe("while the save is pending (the lesson redraws the text at once)", () => {
      beforeEach(newGate);

      it("opens the Undo toolbar on the saved highlight without moving focus, and Undo deletes it", async () => {
        const { container } = render(<SavingParent />);
        await drag(container);
        expect(
          container.querySelector("[data-highlight-id='-1']"),
        ).not.toBeNull();
        await resolveSave();

        expect(
          screen.getByRole("button", { name: "Undo highlight" }),
        ).toBeVisible();
        expect(toolbar()).not.toContainElement(
          document.activeElement as HTMLElement,
        );
        fireEvent.click(screen.getByRole("button", { name: "Undo highlight" }));
        expect(onDelete).toHaveBeenCalledWith([200]);
      });

      it("shows no colour toolbar for a selection change after the quiet window", async () => {
        const { container } = render(<SavingParent />);
        await drag(container);
        await tick(150);
        select(container, ...SQL);
        await tick(SELECTION_DELAY_MS);
        expect(toolbar()).not.toBeInTheDocument();
        await resolveSave();
        expect(
          screen.getByRole("button", { name: "Undo highlight" }),
        ).toBeVisible();
      });

      it("leaves a selection started during the save alone and opens no toolbar", async () => {
        const { container } = render(<SavingParent />);
        await drag(container);
        press(container);
        select(container, 0, 5);
        const clear = jest.spyOn(window.getSelection()!, "removeAllRanges");
        await resolveSave();
        expect(clear).not.toHaveBeenCalled();
        expect(toolbar()).not.toBeInTheDocument();
      });

      it("does nothing when the lesson unmounts first", async () => {
        const view = render(<SavingParent />);
        await drag(view.container);
        view.unmount();
        await resolveSave();
        expect(toolbar()).not.toBeInTheDocument();
      });
    });

    it("opens today's toolbar after Shift is held through a window blur", async () => {
      const container = layer();
      fireEvent.keyDown(container.querySelector(".prose")!, {
        key: "ArrowRight",
        shiftKey: true,
      });
      fireEvent(window, new Event("blur"));
      select(container, ...SQL);
      await tick(SELECTION_DELAY_MS);
      expect(toolbar()).toBeInTheDocument();
      expect(onHighlight).not.toHaveBeenCalled();
    });

    it("falls back to the toolbar when the save throws", async () => {
      onHighlight.mockRejectedValue(new Error("offline"));
      const container = layer();
      await drag(container);
      expect(
        screen.getByRole("button", { name: "Highlight Green" }),
      ).toBeVisible();
    });

    it("falls back to the toolbar when the save fails", async () => {
      onHighlight.mockResolvedValue([null]);
      const container = layer();
      await drag(container);
      expect(
        screen.getByRole("button", { name: "Highlight Green" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Undo highlight" }),
      ).toBeNull();
    });
  });

  describe("touch", () => {
    const touchSelect = async (container: HTMLElement) => {
      press(container, { pointerType: "touch" });
      select(container, ...SQL);
      await tick(SELECTION_DELAY_MS);
    };

    it("leads with Highlight in the mode colour and never saves by itself", async () => {
      setMode(true);
      const container = layer();
      await touchSelect(container);
      await tick(MULTI_CLICK_DELAY_MS * 2);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(screen.getAllByRole("button")[0]).toHaveTextContent("Highlight");
      expect(screen.getAllByRole("button")[0]).toHaveStyle({
        backgroundColor: GREEN,
      });
    });

    it("saves on the tap, then shows Undo and announces it", async () => {
      setMode(true);
      const container = layer();
      await touchSelect(container);
      fireEvent.click(screen.getByRole("button", { name: "Highlight" }));
      await tick(0);
      expect(onHighlight).toHaveBeenCalledWith(
        [{ draft: expect.objectContaining({ text: "SQL", color: GREEN }) }],
        { silent: true },
      );
      expect(
        screen.getByRole("button", { name: "Undo highlight" }),
      ).toBeVisible();
      expect(screen.queryByRole("button", { name: "Highlight" })).toBeNull();
      expect(screen.getByText("Highlighted in Green")).toBeInTheDocument();
    });

    it("merges on a tap across a highlight's edge", async () => {
      setMode(true);
      const container = layer({ highlights: [saved(7, 6, 9)] });
      press(container, { pointerType: "touch" });
      select(container, 8, 12);
      await tick(SELECTION_DELAY_MS);
      fireEvent.click(screen.getByRole("button", { name: "Highlight" }));
      await tick(0);
      expect(onHighlight).toHaveBeenCalledWith(
        [expect.objectContaining({ merge: { baseId: 7, removeIds: [] } })],
        { silent: true },
      );
    });

    it("mode off keeps today's touch toolbar, and a mouse selection has no Highlight button", async () => {
      const container = layer();
      await touchSelect(container);
      expect(screen.queryByRole("button", { name: "Highlight" })).toBeNull();

      setMode(true);
      await drag(container, [0, 5], true);
      expect(screen.queryByRole("button", { name: "Highlight" })).toBeNull();
    });
  });

  it("mode off: a finished selection only opens the toolbar", async () => {
    const container = layer();
    await drag(container);
    expect(onHighlight).not.toHaveBeenCalled();
    expect(toolbar()).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Undo highlight" }),
    ).not.toBeInTheDocument();
  });
});
