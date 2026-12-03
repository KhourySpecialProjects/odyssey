"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ReviewChanges } from "@/types";

type Ctx = {
  changes: ReviewChanges | null;
  setChanges: (changes: ReviewChanges | null) => void;
};

const ReviewChangesContext = createContext<Ctx | null>(null);

/** Holds what the overview page loaded with getReviewChanges, for the Approve dialog (ODY-1012). */
export function ReviewChangesProvider({
  children,
  initial,
}: {
  children: ReactNode;
  /** What the layout loaded, so a lesson URL has the list before the Overview mounts. */
  initial?: ReviewChanges | null;
}) {
  const [changes, setChanges] = useState<ReviewChanges | null>(initial ?? null);
  const value = useMemo(() => ({ changes, setChanges }), [changes]);
  return (
    <ReviewChangesContext.Provider value={value}>
      {children}
    </ReviewChangesContext.Provider>
  );
}

/** What goes live, or null until the overview page has shared it. */
export function useReviewChanges() {
  return useContext(ReviewChangesContext)?.changes ?? null;
}

/** Shares the page's loaded changes with the Approve dialog; the last value stays on lesson pages. */
export function useShareReviewChanges(changes: ReviewChanges | null) {
  const setChanges = useContext(ReviewChangesContext)?.setChanges;
  useEffect(() => {
    if (setChanges) setChanges(changes);
  }, [setChanges, changes]);
}
