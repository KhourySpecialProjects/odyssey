import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { useRef } from "react";
import {
  anchorIn,
  placeAt,
  placePopover,
  readSelection,
  MULTI_CLICK_DELAY_MS,
  SELECTION_DELAY_MS,
  useDismiss,
  useSelectionChange,
  useSelectionEnd,
} from "@/lib/selection";

const rect = (top: number, left: number, width: number, height: number) =>
  ({
    top,
    left,
    width,
    height,
    bottom: top + height,
    right: left + width,
  }) as DOMRect;

function select(node: Node, from: number, toNode: Node, to: number) {
  const range = document.createRange();
  range.setStart(node, from);
  range.setEnd(toNode, to);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
}

afterEach(() => {
  window.getSelection()?.removeAllRanges();
  document.body.innerHTML = "";
});

describe("readSelection", () => {
  const mount = () => {
    document.body.innerHTML =
      '<p id="outside">before</p><div id="box"><p>one <code>two</code> three</p></div>';
    return {
      box: document.getElementById("box")!,
      outside: document.getElementById("outside")!.firstChild!,
    };
  };

  it("is none with nothing selected", () => {
    const { box } = mount();
    expect(readSelection(box)).toEqual({ kind: "none" });
  });

  it("is none for a caret", () => {
    const { box } = mount();
    const text = box.querySelector("p")!.firstChild!;
    select(text, 2, text, 2);
    expect(readSelection(box)).toEqual({ kind: "none" });
  });

  it("is outside when the selection starts outside the container", () => {
    const { box, outside } = mount();
    select(outside, 1, box.querySelector("p")!.firstChild!, 2);
    expect(readSelection(box)).toEqual({ kind: "outside" });
  });

  it("returns the range and text for a selection inside, across inline code", () => {
    const { box } = mount();
    const p = box.querySelector("p")!;
    select(p.firstChild!, 0, p.lastChild!, 3);

    const result = readSelection(box);

    expect(result.kind).toBe("inside");
    if (result.kind !== "inside") return;
    expect(result.text).toBe("one two th");
    expect(result.range.startContainer).toBe(p.firstChild);
  });
});

describe("anchorIn", () => {
  it("measures a rect from the parent's top left", () => {
    const parent = document.createElement("div");
    parent.getBoundingClientRect = () => rect(100, 50, 400, 300);

    expect(anchorIn(parent, rect(130, 90, 40, 20))).toEqual({
      top: 30,
      bottom: 50,
      centerX: 60,
    });
  });
});

describe("placeAt", () => {
  const base = {
    anchor: { top: 200, bottom: 220, centerX: 150 },
    width: 100,
    height: 30,
    parentWidth: 600,
    parentTop: 0,
    headerBottom: 64,
  };

  it("goes above the anchor, centred", () => {
    expect(placeAt(base)).toEqual({ left: 100, top: 162 });
  });

  it("goes below the anchor when above would be under the site header", () => {
    expect(
      placeAt({ ...base, anchor: { top: 80, bottom: 100, centerX: 150 } }),
    ).toEqual({ left: 100, top: 108 });
  });

  it("stays inside the parent at either edge", () => {
    expect(
      placeAt({ ...base, anchor: { ...base.anchor, centerX: 10 } }).left,
    ).toBe(0);
    expect(
      placeAt({ ...base, anchor: { ...base.anchor, centerX: 590 } }).left,
    ).toBe(500);
  });

  it("measures the real header for a rendered popover", () => {
    document.body.innerHTML =
      '<header class="sticky top-0 z-50"></header><div id="parent"><div id="pop"></div></div>';
    const header = document.querySelector("header")!;
    header.getBoundingClientRect = () => rect(0, 0, 1000, 64);
    const parent = document.getElementById("parent")!;
    parent.getBoundingClientRect = () => rect(0, 0, 600, 400);
    Object.defineProperty(parent, "clientWidth", { value: 600 });
    const pop = document.getElementById("pop")!;
    Object.defineProperty(pop, "offsetWidth", { value: 100 });
    Object.defineProperty(pop, "offsetHeight", { value: 30 });

    expect(placePopover(pop, { top: 80, bottom: 100, centerX: 150 })).toEqual({
      left: 100,
      top: 108,
    });
  });
});

describe("useSelectionChange", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const fire = () => document.dispatchEvent(new Event("selectionchange"));

  it("waits for the selection to settle, then calls once", () => {
    const onChange = jest.fn();
    renderHook(() => useSelectionChange(onChange));

    fire();
    act(() => jest.advanceTimersByTime(SELECTION_DELAY_MS - 1));
    fire();
    act(() => jest.advanceTimersByTime(SELECTION_DELAY_MS - 1));
    expect(onChange).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(1));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("calls the latest callback", () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = renderHook(({ cb }) => useSelectionChange(cb), {
      initialProps: { cb: first },
    });
    rerender({ cb: second });

    fire();
    act(() => jest.advanceTimersByTime(SELECTION_DELAY_MS));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("does nothing when disabled, and stops on unmount", () => {
    const onChange = jest.fn();
    const { rerender, unmount } = renderHook(
      ({ on }) => useSelectionChange(onChange, on),
      { initialProps: { on: false } },
    );
    fire();
    act(() => jest.advanceTimersByTime(SELECTION_DELAY_MS));
    expect(onChange).not.toHaveBeenCalled();

    rerender({ on: true });
    fire();
    unmount();
    act(() => jest.advanceTimersByTime(SELECTION_DELAY_MS));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("useSelectionEnd", () => {
  const originalPointerEvent = window.PointerEvent;
  beforeAll(() => {
    // jsdom has no PointerEvent, so pointerType would be dropped
    window.PointerEvent = class extends MouseEvent {
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerType = init.pointerType ?? "";
      }
    } as never;
  });
  afterAll(() => {
    window.PointerEvent = originalPointerEvent;
  });
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function setup(enabled = true) {
    document.body.innerHTML =
      '<p id="outside">before</p><div id="box"><p>one two three</p></div>';
    const box = document.getElementById("box")!;
    const text = box.querySelector("p")!.firstChild!;
    const outside = document.getElementById("outside")!.firstChild!;
    const onEnd = jest.fn();
    const ref = { current: box };
    const hook = renderHook(({ on }) => useSelectionEnd(ref, onEnd, on), {
      initialProps: { on: enabled },
    });
    return { box, text, outside, onEnd, ...hook };
  }
  const frame = (ms = MULTI_CLICK_DELAY_MS) =>
    act(() => void jest.advanceTimersByTime(ms));
  const press = (box: Element, init: PointerEventInit = {}) =>
    fireEvent.pointerDown(box, { pointerType: "mouse", ...init });
  const release = (init: PointerEventInit = {}) =>
    fireEvent.pointerUp(document, { pointerType: "mouse", ...init });

  it("fires once after the button is released, with the final selection", () => {
    const { box, text, onEnd, result } = setup();
    press(box);
    expect(result.current.pointerDown).toBe(true);
    select(text, 0, text, 3);
    document.dispatchEvent(new Event("selectionchange"));
    frame();
    expect(onEnd).not.toHaveBeenCalled();

    select(text, 0, text, 7);
    release();
    expect(result.current.pointerDown).toBe(false);
    frame();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0][0]).toMatchObject({
      text: "one two",
      altKey: false,
    });
  });

  it("fires once for a triple-click, with the last selection", () => {
    const { box, text, onEnd } = setup();
    for (const to of [3, 7, 13]) {
      press(box);
      select(text, 0, text, to);
      release();
      frame(MULTI_CLICK_DELAY_MS - 1);
    }
    expect(onEnd).not.toHaveBeenCalled();
    frame(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0][0].text).toBe("one two three");
  });

  it("fires for a pen", () => {
    const { box, text, onEnd } = setup();
    press(box, { pointerType: "pen" });
    select(text, 0, text, 3);
    release({ pointerType: "pen" });
    frame();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("ignores a non-primary button", () => {
    const { box, text, onEnd, result } = setup();
    select(text, 0, text, 3);
    press(box, { button: 2 });
    expect(result.current.pointerDown).toBe(false);
    release({ button: 2 });
    frame();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("clears pointerDown on pointercancel without firing", () => {
    const { box, text, onEnd, result } = setup();
    press(box);
    select(text, 0, text, 3);
    fireEvent.pointerCancel(document, { pointerType: "mouse" });
    expect(result.current.pointerDown).toBe(false);
    frame();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("reports the Alt key from the release", () => {
    const { box, text, onEnd } = setup();
    press(box);
    select(text, 0, text, 3);
    release({ altKey: true });
    frame();
    expect(onEnd.mock.calls[0][0].altKey).toBe(true);
  });

  it("ignores a press that started outside the container", () => {
    const { outside, text, onEnd } = setup();
    fireEvent.pointerDown(outside.parentElement!, { pointerType: "mouse" });
    select(text, 0, text, 3);
    release();
    frame();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("ignores touch", () => {
    const { box, text, onEnd, result } = setup();
    press(box, { pointerType: "touch" });
    expect(result.current.pointerDown).toBe(false);
    select(text, 0, text, 3);
    release({ pointerType: "touch" });
    frame();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("ignores a selection that reaches outside the container", () => {
    const { box, text, outside, onEnd } = setup();
    press(box);
    select(outside, 0, text, 3);
    release();
    frame();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("fires once when Shift is released after Shift+arrow", () => {
    const { text, onEnd } = setup();
    select(text, 0, text, 3);
    fireEvent.keyDown(document, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(document, { key: "ArrowRight", shiftKey: true });
    expect(onEnd).not.toHaveBeenCalled();
    fireEvent.keyUp(document, { key: "ArrowRight" });
    expect(onEnd).not.toHaveBeenCalled();

    fireEvent.keyUp(document, { key: "Shift", altKey: true });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0][0].altKey).toBe(true);
    fireEvent.keyUp(document, { key: "Shift" });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("fires for Shift+Home and Shift+End", () => {
    const { text, onEnd } = setup();
    select(text, 0, text, 3);
    fireEvent.keyDown(document, { key: "End", shiftKey: true });
    fireEvent.keyUp(document, { key: "Shift" });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("ignores Ctrl/Cmd+A", () => {
    const { text, onEnd } = setup();
    select(text, 0, text, 3);
    fireEvent.keyDown(document, { key: "Control", ctrlKey: true });
    fireEvent.keyDown(document, { key: "a", ctrlKey: true });
    fireEvent.keyUp(document, { key: "a", ctrlKey: true });
    fireEvent.keyUp(document, { key: "Control" });
    fireEvent.keyDown(document, { key: "a", metaKey: true });
    fireEvent.keyUp(document, { key: "Meta" });
    frame();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("ignores Shift+arrow inside a textarea", () => {
    const { text, onEnd } = setup();
    select(text, 0, text, 3);
    const area = document.body.appendChild(document.createElement("textarea"));
    fireEvent.keyDown(area, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyUp(area, { key: "Shift" });
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("ignores a Shift keyboard selection that reaches outside", () => {
    const { text, outside, onEnd } = setup();
    select(outside, 0, text, 3);
    fireEvent.keyDown(document, { key: "ArrowUp", shiftKey: true });
    fireEvent.keyUp(document, { key: "Shift" });
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("does nothing when disabled, and stops on unmount", () => {
    const off = setup(false);
    press(off.box);
    select(off.text, 0, off.text, 3);
    release();
    frame();
    expect(off.onEnd).not.toHaveBeenCalled();
    off.unmount();

    const on = setup();
    press(on.box);
    select(on.text, 0, on.text, 3);
    release();
    on.unmount();
    frame();
    expect(on.onEnd).not.toHaveBeenCalled();
  });
});

describe("useDismiss", () => {
  function Popover({ onClose }: { onClose: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    useDismiss(ref, onClose);
    return (
      <div>
        <div ref={ref} data-testid="pop">
          <button type="button">inside</button>
        </div>
        <p data-testid="out">outside</p>
      </div>
    );
  }

  it("closes on Escape and on a pointer down outside, not inside", () => {
    const onClose = jest.fn();
    const { getByTestId, getByRole } = render(<Popover onClose={onClose} />);

    fireEvent.pointerDown(getByRole("button", { name: "inside" }));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(getByTestId("out"));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
