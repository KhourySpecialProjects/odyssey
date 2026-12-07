import { flashMarks, scrollToCenter, showHighlight } from "@/lib/show-marks";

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

describe("flashMarks across classes", () => {
  it("a lesson flash doesn't cancel a review flash", () => {
    const review = span();
    const lesson = span();
    flashMarks([review], "review-mark--flash", 600);
    flashMarks([lesson], "lesson-mark--flash", 600);
    expect(review.classList.contains("review-mark--flash")).toBe(true);
    expect(lesson.classList.contains("lesson-mark--flash")).toBe(true);
  });
});

describe("showHighlight", () => {
  const page = (html: string) => {
    const root = document.createElement("div");
    root.innerHTML = html;
    root.querySelectorAll("*").forEach((e) => (e.scrollIntoView = jest.fn()));
    return root;
  };

  it("centres and flashes every piece of a found highlight", () => {
    const root = page(
      `<p><span class="lesson-highlight" data-highlight-id="3">a</span><b class="lesson-highlight" data-highlight-id="3">b</b></p>`,
    );
    expect(showHighlight(root, 3)).toBe("shown");
    const [a, b] = Array.from(root.querySelectorAll(".lesson-highlight"));
    expect(a.scrollIntoView).toHaveBeenCalledWith({
      block: "center",
      behavior: "smooth",
    });
    expect(a.classList.contains("lesson-mark--flash")).toBe(true);
    expect(b.classList.contains("lesson-mark--flash")).toBe(true);
  });

  it("scrolls to the block for a code-block piece", () => {
    const root = page(
      `<div data-lesson-block="1"><div class="cm-content"><span class="lesson-highlight" data-highlight-id="3">a</span></div></div>`,
    );
    expect(showHighlight(root, 3)).toBe("shown");
    expect(
      root.querySelector("[data-lesson-block]")!.scrollIntoView,
    ).toHaveBeenCalled();
  });

  it("reports missing and scrolls nothing", () => {
    const root = page(
      `<p class="lesson-highlight" data-highlight-id="4">a</p>`,
    );
    expect(showHighlight(root, 3)).toBe("missing");
    expect(root.querySelector("p")!.scrollIntoView).not.toHaveBeenCalled();
  });
});
