import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SelectionToolbar } from "@/components/droplets/lessons/selection-toolbar";
import { HIGHLIGHT_COLORS } from "@/lib/highlight-colors";

const COLOURS = HIGHLIGHT_COLORS.map(({ label }) => `Highlight ${label}`);
const onExplain = jest.fn();

const renderToolbar = (
  props: Partial<ComponentProps<typeof SelectionToolbar>> = {},
) =>
  render(
    <SelectionToolbar
      anchor={{ top: 100, bottom: 120, centerX: 50 }}
      selectedColor={HIGHLIGHT_COLORS[0].color}
      isOnHighlight={false}
      onApplyColor={jest.fn()}
      onDelete={jest.fn()}
      onNote={jest.fn()}
      onClose={jest.fn()}
      {...props}
    />,
  );

const labels = () =>
  screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));

describe("SelectionToolbar (ODY-889)", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ["no Mentor", {}, ["Add note"]],
    ["Mentor", { onExplain }, ["Add note", "Explain with Mentor"]],
    [
      "Mentor, on a highlight",
      { onExplain, isOnHighlight: true },
      ["Add note", "Explain with Mentor", "Remove highlight"],
    ],
    [
      "a highlight, no Mentor",
      { isOnHighlight: true },
      ["Add note", "Remove highlight"],
    ],
  ])(
    "with %s, one tab stop and the arrow keys go through every button in order",
    async (_name, props, after) => {
      renderToolbar(props);
      const order = [...COLOURS, ...after];
      expect(labels()).toEqual(order);
      expect(
        screen.getAllByRole("button").filter((b) => b.tabIndex === 0),
      ).toHaveLength(1);

      await userEvent.tab();
      for (const name of [...order.slice(1), order[0]]) {
        await userEvent.keyboard("{ArrowRight}");
        expect(screen.getByRole("button", { name })).toHaveFocus();
      }
      await userEvent.keyboard("{End}");
      expect(screen.getByRole("button", { name: order.at(-1) })).toHaveFocus();
    },
  );

  it.each([
    ["Enter", "{Enter}"],
    ["Space", " "],
  ])("%s applies the focused colour", async (_key, key) => {
    const onApplyColor = jest.fn();
    renderToolbar({ onApplyColor });
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(key);
    expect(onApplyColor).toHaveBeenCalledTimes(1);
    expect(onApplyColor).toHaveBeenCalledWith(HIGHLIGHT_COLORS[1].color);
  });

  it.each(["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"])(
    "%s moves the one tab stop with focus, and swatches are labelled",
    async (key) => {
      renderToolbar();
      await userEvent.tab();
      await userEvent.keyboard(`{${key}}`);
      const buttons = screen.getAllByRole("button");
      expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([
        document.activeElement,
      ]);
      expect(
        buttons
          .slice(0, COLOURS.length)
          .map((b) => b.getAttribute("aria-label")),
      ).toEqual(COLOURS);
    },
  );

  it("Escape closes the toolbar and returns focus to the lesson text", async () => {
    const onClose = jest.fn();
    const text = <p tabIndex={0}>Lesson text</p>;
    const { rerender } = render(text);
    screen.getByText("Lesson text").focus();
    rerender(
      <>
        {text}
        <SelectionToolbar
          anchor={{ top: 100, bottom: 120, centerX: 50 }}
          selectedColor={HIGHLIGHT_COLORS[0].color}
          isOnHighlight={false}
          onApplyColor={jest.fn()}
          onDelete={jest.fn()}
          onNote={jest.fn()}
          onClose={onClose}
        />
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole("button", { name: COLOURS[0] })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByText("Lesson text")).toHaveFocus();
  });

  it("Explain asks Mentor without clearing the selected text", async () => {
    renderToolbar({ onExplain });
    const explain = screen.getByRole("button", { name: "Explain with Mentor" });

    // Default prevented: a mouse down would otherwise drop the selection
    expect(fireEvent.mouseDown(explain)).toBe(false);
    await userEvent.click(explain);
    expect(onExplain).toHaveBeenCalledTimes(1);
  });

  it.each([
    [false, "Remove highlight"],
    [true, "Undo highlight"],
  ])("with undo=%s the delete button reads %s", async (undo, name) => {
    const onDelete = jest.fn();
    renderToolbar({ isOnHighlight: true, undo, onDelete });
    await userEvent.click(screen.getByRole("button", { name }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("with quickColor, a large Highlight button comes first in the roving order", async () => {
    const onQuickHighlight = jest.fn();
    renderToolbar({ quickColor: "#86efac", onQuickHighlight, onExplain });
    expect(labels()).toEqual([
      null,
      ...COLOURS,
      "Add note",
      "Explain with Mentor",
    ]);
    const quick = screen.getByRole("button", { name: "Highlight" });
    expect(screen.getAllByRole("button")[0]).toBe(quick);
    expect(quick).toHaveStyle({ backgroundColor: "#86efac" });

    await userEvent.tab();
    expect(quick).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: COLOURS[0] })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(
      screen.getByRole("button", { name: "Explain with Mentor" }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    expect(onQuickHighlight).toHaveBeenCalledTimes(1);
  });

  it("without quickColor there is no Highlight button", () => {
    renderToolbar();
    expect(screen.queryByRole("button", { name: "Highlight" })).toBeNull();
  });
});
