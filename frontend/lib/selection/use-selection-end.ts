"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { readSelection } from "./read";

/** A finished selection inside the container, and whether Alt/Option was held */
export type SelectionEnd = { range: Range; text: string; altKey: boolean };

const SELECT_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

/**
 * Calls `onEnd` once when the reader stops selecting inside `container`:
 * mouse or pen on release, keyboard on Shift release. Ctrl/Cmd+A, touch and
 * selections reaching outside the container are ignored. `pointerDown` is
 * true while a mouse or pen button is held after pressing inside.
 */
export function useSelectionEnd(
  container: RefObject<HTMLElement | null>,
  onEnd: (selection: SelectionEnd) => void,
  enabled = true,
) {
  const [pointerDown, setPointerDown] = useState(false);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  });

  useEffect(() => {
    const root = container.current;
    if (!enabled || !root) return;
    let pressed = false;
    let extending = false;
    let frame = 0;

    const finish = (altKey: boolean) => {
      const selection = readSelection(root);
      if (selection.kind === "inside") {
        const { range, text } = selection;
        onEndRef.current({ range, text, altKey });
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pressed = true;
      setPointerDown(true);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!pressed) return;
      pressed = false;
      setPointerDown(false);
      if (e.type === "pointercancel") return;
      // Wait a frame so double- and triple-click selections are complete
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => finish(e.altKey));
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && SELECT_KEYS.has(e.key)) extending = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Shift" || !extending) return;
      extending = false;
      finish(e.altKey);
    };

    root.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    return () => {
      cancelAnimationFrame(frame);
      setPointerDown(false);
      root.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerUp);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("keyup", handleKeyUp);
    };
  }, [container, enabled]);

  return { pointerDown };
}
