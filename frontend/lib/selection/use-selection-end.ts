"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { readSelection } from "./read";

/** A finished selection inside the container, and whether Alt/Option was held */
export type SelectionEnd = { range: Range; text: string; altKey: boolean };

export const SELECT_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

/** Wait after release so a double- or triple-click fires once, with the last selection */
export const MULTI_CLICK_DELAY_MS = 300;

export const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(target.tagName));

/**
 * Calls `onEnd` once when the reader stops selecting inside `container`
 * (primary mouse or pen button released, or Shift released after Shift+arrow).
 * The container must be mounted when the hook runs; `pointerDown` is true mid-press.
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
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (altKey: boolean) => {
      const selection = readSelection(root);
      if (selection.kind === "inside") {
        const { range, text } = selection;
        onEndRef.current({ range, text, altKey });
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      clearTimeout(timer);
      pressed = true;
      setPointerDown(true);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!pressed) return;
      pressed = false;
      setPointerDown(false);
      if (e.type === "pointercancel") return;
      const altKey = e.altKey;
      timer = setTimeout(() => finish(altKey), MULTI_CLICK_DELAY_MS);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && SELECT_KEYS.has(e.key) && !isEditable(e.target))
        extending = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Shift" || !extending) return;
      extending = false;
      if (isEditable(e.target)) return;
      finish(e.altKey);
    };

    root.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    return () => {
      clearTimeout(timer);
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
