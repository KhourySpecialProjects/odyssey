import { flashMarks, scrollToCenter } from "@/lib/show-marks";

const reduce = (on: boolean) => {
  window.matchMedia = (() => ({
    matches: on,
  })) as unknown as typeof window.matchMedia;
};
const span = () => document.createElement("span");

beforeEach(() => {
  jest.useFakeTimers();
  reduce(false);
});
afterEach(() => jest.useRealTimers());

describe("flashMarks", () => {
  it("adds the class, then removes it after ms", () => {
    const s = span();
    flashMarks([s], "x--flash", 600);
    expect(s.classList.contains("x--flash")).toBe(true);
    jest.advanceTimersByTime(600);
    expect(s.classList.contains("x--flash")).toBe(false);
  });

  it("restarts on a repeat", () => {
    const a = span();
    const b = span();
    flashMarks([a], "x--flash", 600);
    jest.advanceTimersByTime(400);
    flashMarks([b], "x--flash", 600);
    expect(a.classList.contains("x--flash")).toBe(false);
    jest.advanceTimersByTime(400);
    expect(b.classList.contains("x--flash")).toBe(true);
    jest.advanceTimersByTime(200);
    expect(b.classList.contains("x--flash")).toBe(false);
  });

  it("does nothing under reduced motion", () => {
    reduce(true);
    const s = span();
    flashMarks([s], "x--flash", 600);
    expect(s.classList.contains("x--flash")).toBe(false);
  });
});

describe("scrollToCenter", () => {
  it("scrolls smoothly to the center", () => {
    const el = span();
    el.scrollIntoView = jest.fn();
    scrollToCenter(el);
    expect(el.scrollIntoView).toHaveBeenCalledWith({
      block: "center",
      behavior: "smooth",
    });
  });

  it("uses auto behavior under reduced motion", () => {
    reduce(true);
    const el = span();
    el.scrollIntoView = jest.fn();
    scrollToCenter(el);
    expect(el.scrollIntoView).toHaveBeenCalledWith({
      block: "center",
      behavior: "auto",
    });
  });
});
