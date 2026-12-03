"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Debounced autosave: one request in flight, the latest value wins. Flushes on
 * unmount and pagehide; `flush` also retries after an error.
 */
export function useAutosave(
  save: (value: string) => Promise<boolean>,
  saved: string,
  delay = 800,
) {
  const [state, setState] = useState<SaveState>("idle");
  const saveRef = useRef(save);
  const pending = useRef<string | null>(null);
  const savedRef = useRef(saved);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    saveRef.current = save;
  });

  const run = useCallback(async () => {
    if (inFlight.current) return;
    const value = pending.current;
    pending.current = null;
    if (value === null || value === savedRef.current) return;

    inFlight.current = true;
    if (mounted.current) setState("saving");
    let ok = false;
    try {
      ok = await saveRef.current(value);
    } catch {
      ok = false;
    }
    inFlight.current = false;

    if (ok) savedRef.current = value;
    else if (pending.current === null) pending.current = value;
    if (mounted.current) setState(ok ? "saved" : "error");
    // Edits that arrived mid-save go out now unless a debounce timer will send them
    if (ok && pending.current !== null && timer.current === undefined) run();
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    return run();
  }, [run]);

  const schedule = useCallback(
    (value: string) => {
      pending.current = value;
      setState((s) => (s === "saved" ? "idle" : s));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = undefined;
        run();
      }, delay);
    },
    [run, delay],
  );

  useEffect(() => {
    mounted.current = true;
    const onHide = () => {
      flush();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      mounted.current = false;
      flush();
    };
  }, [flush]);

  return { state, schedule, flush };
}
