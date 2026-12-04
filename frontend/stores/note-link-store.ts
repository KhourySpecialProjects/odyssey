import { create } from "zustand";

/** The highlight a note and its text are lit for, and which side asked */
export type NoteLit = { highlightId: number; from: "note" | "text" } | null;

interface NoteLinkState {
  lit: NoteLit;
  setLit: (lit: NoteLit) => void;
  /** Highlight ids a note links to; read with getState(), never subscribed by the lesson */
  linkedIds: ReadonlySet<number>;
  setLinkedIds: (ids: ReadonlySet<number>) => void;
}

export const useNoteLinkStore = create<NoteLinkState>((set, get) => ({
  lit: null,
  setLit: (lit) => {
    const now = get().lit;
    if (now?.highlightId === lit?.highlightId && now?.from === lit?.from)
      return;
    set({ lit });
  },
  linkedIds: new Set(),
  setLinkedIds: (linkedIds) => set({ linkedIds }),
}));
