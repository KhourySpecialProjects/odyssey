"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  initialSaveState,
  saveReducer,
  summarize,
  type SaveOutcome,
  type SaveSummary,
} from "@/lib/save-state";

export type SaveTracker = {
  change: (key: string) => void;
  run: (key: string, save: () => Promise<SaveOutcome>) => Promise<SaveOutcome>;
  setRetry: (key: string, fn: (() => unknown) | null) => void;
  clear: (...keys: string[]) => void;
};

const NO_TRACKER: SaveTracker = {
  change: () => {},
  run: (_key, save) => save(),
  setRetry: () => {},
  clear: () => {},
};

type SaveStateValue = {
  summary: SaveSummary;
  canRetry: boolean;
  retry: () => void;
};

const TrackerContext = createContext<SaveTracker>(NO_TRACKER);
const StateContext = createContext<SaveStateValue | null>(null);

/** Tracks autosaves for the draft screen; writers get a stable tracker (ODY-535). */
export function SaveStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(saveReducer, initialSaveState);
  const seqRef = useRef(0);
  const retries = useRef(new Map<string, () => unknown>());
  const [retryKeys, setRetryKeys] = useState<ReadonlySet<string>>(new Set());
  const stateRef = useRef(state);
  stateRef.current = state;

  const tracker = useMemo<SaveTracker>(
    () => ({
      change: (key) => dispatch({ type: "change", key }),
      run: async (key, save) => {
        const seq = ++seqRef.current;
        dispatch({ type: "start", key, seq });
        let outcome: SaveOutcome;
        try {
          outcome = await save();
        } catch (error) {
          console.error("Autosave failed", error);
          outcome = "failed";
        }
        dispatch({ type: "done", key, seq, outcome, at: Date.now() });
        return outcome;
      },
      setRetry: (key, fn) => {
        if (fn) retries.current.set(key, fn);
        else retries.current.delete(key);
        const has = retries.current.has(key);
        setRetryKeys((prev) => {
          if (prev.has(key) === has) return prev;
          const next = new Set(prev);
          if (has) next.add(key);
          else next.delete(key);
          return next;
        });
      },
      clear: (...keys) => dispatch({ type: "clear", keys }),
    }),
    [],
  );

  const errorKeys = Object.keys(state.sources).filter(
    (k) => state.sources[k].status === "error",
  );
  const canRetry = errorKeys.some((k) => retryKeys.has(k));
  const retry = useCallback(() => {
    Object.entries(stateRef.current.sources).forEach(([key, s]) => {
      if (s.status === "error") retries.current.get(key)?.();
    });
  }, []);

  const value = useMemo(
    () => ({ summary: summarize(state), canRetry, retry }),
    [state, canRetry, retry],
  );

  return (
    <TrackerContext.Provider value={tracker}>
      <StateContext.Provider value={value}>{children}</StateContext.Provider>
    </TrackerContext.Provider>
  );
}

export const useSaveTracker = () => useContext(TrackerContext);
export const useSaveState = () => useContext(StateContext);
