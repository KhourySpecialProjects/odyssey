import { act, renderHook } from "@testing-library/react";
import { useHideOnScroll } from "@/hooks/use-hide-on-scroll";

const setScrollY = (y: number) =>
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
const scrollTo = (y: number) =>
  act(() => {
    setScrollY(y);
    window.dispatchEvent(new Event("scroll"));
  });

beforeEach(() => setScrollY(0));

describe("useHideOnScroll (ODY-1001)", () => {
  it("hides while scrolling down and shows on the way up or near the top", () => {
    const { result } = renderHook(() => useHideOnScroll(true));
    const steps: [y: number, hidden: boolean][] = [
      [300, true],
      [304, true], // under the jitter threshold: no change
      [200, false],
      [400, true],
      [30, false], // back near the top
    ];

    for (const [y, hidden] of steps) {
      scrollTo(y);
      expect(result.current).toBe(hidden);
    }
  });

  it("never hides when disabled", () => {
    const { result } = renderHook(() => useHideOnScroll(false));

    scrollTo(500);

    expect(result.current).toBe(false);
  });
});
