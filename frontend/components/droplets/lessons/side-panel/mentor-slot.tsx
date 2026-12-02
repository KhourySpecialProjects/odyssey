"use client";

import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

/** How the shell and Mentor's view hand focus to each other. */
export type MentorFocusBridge = {
  /** The shell opened loud on Mentor before its view mounted */
  pending: boolean;
  /** Set by the view: focuses Got it, the composer or Close */
  focusView: (() => void) | null;
  /** Set by the shell: focuses the header's Close button */
  focusClose: (() => void) | null;
};

type MentorSlot = {
  element: HTMLElement | null;
  setElement: (el: HTMLElement | null) => void;
  bridge: MutableRefObject<MentorFocusBridge>;
};

const SlotContext = createContext<MentorSlot | null>(null);

// The view is portalled, so React events from it bubble to the slot's ancestors and the shell's twice.
/** Holds the Mentor tab's slot element; its state is local so the lesson never re-renders. */
export function MentorSlotProvider({ children }: { children: ReactNode }) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const bridge = useRef<MentorFocusBridge>({
    pending: false,
    focusView: null,
    focusClose: null,
  });
  const value = useMemo(
    () => ({ element, setElement, bridge }),
    [element, setElement],
  );
  return <SlotContext.Provider value={value}>{children}</SlotContext.Provider>;
}

export function useMentorSlot() {
  const value = useContext(SlotContext);
  if (!value) throw new Error("useMentorSlot needs a MentorSlotProvider");
  return value;
}
