import { render } from "@testing-library/react";
import Block from "@/components/droplets/lessons/generic-block-renderer";
import { HighlightLayer } from "@/components/droplets/lessons/highlight-layer";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";
import type { HighlightColor } from "@/types";

const layer = (canHighlight = true) =>
  render(
    <HighlightLayer
      highlights={[]}
      canHighlight={canHighlight}
      onHighlight={jest.fn()}
      onRecolorHighlight={jest.fn()}
      onDeleteHighlight={jest.fn()}
      onNote={jest.fn()}
    >
      <Block block={{ id: 1, content: "<p>Learn SQL today</p>" }} />
    </HighlightLayer>,
  ).container.firstElementChild as HTMLElement;

const setMode = (on: boolean, color: HighlightColor) =>
  useHighlightModeStore.setState({ on, color });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setMode(false, "#fff300");
});

describe("HighlightLayer", () => {
  describe("selection preview", () => {
    it.each<[HighlightColor, string]>([
      ["#86efac", "#86efac"],
      ["#fff300", "#fef08a"],
    ])("tints the root in %s while the mode is on", (color, shown) => {
      setMode(true, color);
      const root = layer();
      expect(root).toHaveAttribute("data-highlight-mode", color);
      expect(root).toHaveClass("mode-selection");
      expect(root.style.getPropertyValue("--mode-selection")).toBe(shown);
    });

    it.each([
      ["the mode is off", true, false],
      ["highlighting isn't allowed", false, true],
    ])("leaves the root plain when %s", (_n, canHighlight, on) => {
      setMode(on, "#86efac");
      const root = layer(canHighlight);
      expect(root).not.toHaveAttribute("data-highlight-mode");
      expect(root).not.toHaveClass("mode-selection");
    });
  });
});
