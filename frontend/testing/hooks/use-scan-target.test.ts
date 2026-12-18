import { act, renderHook } from "@testing-library/react";
import {
  SCAN_HIGHLIGHT,
  useScanTarget,
  wordRanges,
} from "@/hooks/use-scan-target";

// A scan flag's Go to lesson (ODY-913). jsdom has no CSS Custom Highlight
// API or Web Animations, so both are stubbed.

class FakeHighlight {
  ranges: Range[];
  constructor(...ranges: Range[]) {
    this.ranges = ranges;
  }
}
const highlights = new Map<string, FakeHighlight>();
const scrollIntoView = jest.fn();
const cancel = jest.fn();
const animate = jest.fn(() => ({ cancel }));

const lit = () =>
  (highlights.get(SCAN_HIGHLIGHT)?.ranges ?? []).map((r) => r.toString());
const go = (search: string) =>
  window.history.replaceState(null, "", `/draft/d/drop/loops${search}`);

/** BlockNote's markup: outer > container > content, both with the id */
const editorBlock = (id: string, text: string, type = "paragraph") =>
  `<div class="bn-block-outer" data-node-type="blockOuter" data-id="${id}"><div class="bn-block" data-node-type="blockContainer" data-id="${id}"><div class="bn-block-content" data-content-type="${type}"><p class="bn-inline-content">${text}</p></div></div></div>`;
const editor = (html: string) =>
  `<div class="bn-block-group" data-node-type="blockGroup">${html}</div>`;

beforeEach(() => {
  jest.clearAllMocks();
  animate.mockImplementation(() => ({ cancel }));
  jest.useRealTimers();
  highlights.clear();
  Object.assign(CSS, { highlights });
  Object.assign(globalThis, { Highlight: FakeHighlight });
  Element.prototype.scrollIntoView = scrollIntoView;
  Element.prototype.animate = animate as unknown as Element["animate"];
  (window.matchMedia as jest.Mock).mockImplementation(() => ({
    matches: false,
  }));
  document.body.innerHTML = "";
  go("");
});

afterAll(() => {
  delete (CSS as { highlights?: unknown }).highlights;
  delete (globalThis as { Highlight?: unknown }).Highlight;
});

describe("useScanTarget (ODY-913)", () => {
  it("scrolls to the block's words and highlights them there only, with no block mark", () => {
    document.body.innerHTML =
      editorBlock("a", "We recieve the file.") +
      editorBlock("b", "We recieve <b>untill</b> noon, recieved untill-ish.");
    go("?block=b&words=recieve&words=untill");

    renderHook(() => useScanTarget());

    expect(scrollIntoView).toHaveBeenCalledWith({
      block: "center",
      behavior: "smooth",
    });
    expect(scrollIntoView.mock.contexts[0]).toBe(
      document.querySelector('[data-id="b"] p'),
    );
    expect(animate).not.toHaveBeenCalled();
    // Whole words: not "recieved" or "untill-ish"
    expect(lit()).toEqual(["recieve", "untill"]);
    expect(window.location.search).toBe("");
  });

  it("highlights words in a list's later items, which its flag covers", () => {
    document.body.innerHTML = editor(
      editorBlock("l1", "Frist item", "bulletListItem") +
        editorBlock("l2", "Secnd item", "bulletListItem") +
        editorBlock("p", "Frist again") +
        editorBlock("l3", "Frist later list", "bulletListItem"),
    );
    go("?block=l1&words=Frist&words=Secnd");

    renderHook(() => useScanTarget());

    // The list ends at the paragraph
    expect(lit()).toEqual(["Frist", "Secnd"]);
  });

  it.each([
    ["a Classic block", `<div data-block-id="7"><p>Teh end</p></div>`, "7"],
    ["the lesson name", `<h1 data-lesson-title>Teh basics</h1>`, "title"],
  ])("finds %s", (_n, html, block) => {
    document.body.innerHTML = html;
    go(`?block=${block}&words=Teh`);

    renderHook(() => useScanTarget());

    expect(scrollIntoView).toHaveBeenCalled();
    expect(lit()).toEqual(["Teh"]);
  });

  it.each([
    ["no words", "?block=a"],
    ["words that aren't found", "?block=a&words=Nope"],
  ])("marks the block, until a click or key, for %s", (_n, search) => {
    document.body.innerHTML = editorBlock("a", "Some text");
    go(search);

    renderHook(() => useScanTarget());

    expect(scrollIntoView).toHaveBeenCalled();
    expect(highlights.size).toBe(0);
    expect(animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ fill: "forwards", duration: 300 }),
    );
    expect(cancel).not.toHaveBeenCalled();
  });

  it.each(["pointerdown", "keydown"])(
    "clears the block mark on the first %s, once",
    (type) => {
      document.body.innerHTML = editorBlock("a", "Some text");
      go("?block=a");
      renderHook(() => useScanTarget());

      document.dispatchEvent(new Event(type));
      document.dispatchEvent(new Event(type));

      expect(cancel).toHaveBeenCalledTimes(1);
    },
  );

  it("marks the block without a fade under reduced motion", () => {
    (window.matchMedia as jest.Mock).mockImplementation(() => ({
      matches: true,
    }));
    document.body.innerHTML = editorBlock("a", "Some text");
    go("?block=a");

    renderHook(() => useScanTarget());

    expect(animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ duration: 0, fill: "forwards" }),
    );
  });

  it("finds a lesson flag's sentence in any block and scrolls to it", () => {
    document.body.innerHTML = editor(
      editorBlock("a", "One short.") +
        editorBlock("b", "Two short.") +
        editorBlock("c", "A very long sentence here. Tail."),
    );
    go("?block=lesson&words=A%20very%20long%20sentence%20here.");

    renderHook(() => useScanTarget());

    expect(lit()).toEqual(["A very long sentence here."]);
    expect(scrollIntoView.mock.contexts[0]).toBe(
      document.querySelector('[data-id="c"] p'),
    );
    expect(animate).not.toHaveBeenCalled();
  });

  it("marks the lesson title when no lesson sentence is found", () => {
    document.body.innerHTML =
      `<h1 data-lesson-title>Basics</h1>` + editorBlock("a", "Short.");
    go("?block=lesson&words=Gone.");

    renderHook(() => useScanTarget());

    expect(animate.mock.contexts[0]).toBe(
      document.querySelector("[data-lesson-title]"),
    );
    expect(scrollIntoView.mock.contexts[0]).toBe(
      document.querySelector("[data-lesson-title]"),
    );
  });

  it("waits for the editor to mount", () => {
    jest.useFakeTimers();
    go("?block=a&words=Teh");
    renderHook(() => useScanTarget());
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(window.location.search).not.toBe("");

    document.body.innerHTML = editorBlock("a", "Teh end");
    act(() => jest.advanceTimersByTime(100));

    expect(lit()).toEqual(["Teh"]);
    expect(window.location.search).toBe("");
  });

  it("gives up quietly when the block is gone, and clears the URL", () => {
    jest.useFakeTimers();
    document.body.innerHTML = editorBlock("other", "Teh end");
    go("?block=a&words=Teh");

    renderHook(() => useScanTarget());
    act(() => jest.advanceTimersByTime(8000));

    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(highlights.size).toBe(0);
    expect(window.location.search).toBe("");
  });

  it("drops a word's highlight once it's fixed, and keeps the rest", async () => {
    document.body.innerHTML = editorBlock("a", "We recieve it untill noon.");
    go("?block=a&words=recieve&words=untill");
    renderHook(() => useScanTarget());
    expect(lit()).toEqual(["recieve", "untill"]);

    const p = document.querySelector('[data-id="a"] p')!;
    p.firstChild!.textContent = "We receive it untill noon.";
    await act(() => Promise.resolve()); // MutationObserver callbacks are microtasks

    expect(lit()).toEqual(["untill"]);
  });

  it("clears the highlight when the lesson page closes", () => {
    document.body.innerHTML = editorBlock("a", "Teh end");
    go("?block=a&words=Teh");
    const { unmount } = renderHook(() => useScanTarget());
    expect(highlights.has(SCAN_HIGHLIGHT)).toBe(true);

    unmount();

    expect(highlights.has(SCAN_HIGHLIGHT)).toBe(false);
  });

  it("removes the block mark and its listeners when the lesson page closes", () => {
    document.body.innerHTML = editorBlock("a", "Some text");
    go("?block=a");
    const { unmount } = renderHook(() => useScanTarget());

    unmount();
    document.dispatchEvent(new Event("pointerdown"));

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("still scrolls, without a highlight, where it isn't available", () => {
    delete (CSS as { highlights?: unknown }).highlights;
    (window.matchMedia as jest.Mock).mockImplementation(() => ({
      matches: true,
    }));
    document.body.innerHTML = editorBlock("a", "Teh end");
    go("?block=a&words=Teh");

    renderHook(() => useScanTarget());

    expect(scrollIntoView).toHaveBeenCalledWith({
      block: "center",
      behavior: "auto",
    });
    expect(animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ duration: 0 }),
    );
  });

  it("does nothing without a target in the URL", () => {
    document.body.innerHTML = editorBlock("a", "Teh end");

    renderHook(() => useScanTarget());

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe("wordRanges", () => {
  it.each([
    ["case and escaping", "Teh teh a.b axb", ["Teh", "a.b"], ["Teh", "a.b"]],
    [
      "a phrase across inline tags",
      "the <b>the</b> end",
      ["the the"],
      ["the the"],
    ],
    [
      "extra whitespace",
      "do a sanity  check",
      ["sanity check"],
      ["sanity  check"],
    ],
    ["a bracket token", "Call it (twice.", ["(twice."], ["(twice."]],
    ["whole words only", "recieved recieve", ["recieve"], ["recieve"]],
    ["a blank word", "anything", [" "], []],
  ])("matches %s", (_n, html, words, expected) => {
    const root = document.createElement("p");
    root.innerHTML = html;

    expect(wordRanges([root], words).map(String)).toEqual(expected);
  });
});
