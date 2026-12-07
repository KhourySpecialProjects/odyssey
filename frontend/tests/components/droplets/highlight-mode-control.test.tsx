import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HighlightModeControl } from "@/components/droplets/lessons/highlight-mode-control";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";

const mode = () => useHighlightModeStore.getState();

beforeEach(() => {
  act(() => useHighlightModeStore.setState({ on: false, color: "#fff300" }));
});

describe("HighlightModeControl", () => {
  it("toggles the mode through a switch and shows swatches only while on", async () => {
    render(<HighlightModeControl />);
    const toggle = screen.getByRole("switch", { name: "Highlight mode" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();

    await userEvent.click(toggle);
    expect(mode().on).toBe(true);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getAllByRole("radio")).toHaveLength(5);

    await userEvent.click(toggle);
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("picks a colour by name and moves it with the arrow keys", async () => {
    act(() => mode().setOn(true));
    render(<HighlightModeControl />);
    expect(screen.getByRole("radio", { name: "Yellow" })).toBeChecked();

    await userEvent.click(screen.getByRole("radio", { name: "Green" }));
    expect(mode().color).toBe("#86efac");

    await userEvent.keyboard("{ArrowRight}");
    expect(mode().color).toBe("#93c5fd");
    expect(screen.getByRole("radio", { name: "Blue" })).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Pink" })).toHaveFocus();
    expect(mode().color).toBe("#f9a8d4");
    await userEvent.keyboard("{ArrowLeft}");
    expect(mode().color).toBe("#93c5fd");
  });
});
