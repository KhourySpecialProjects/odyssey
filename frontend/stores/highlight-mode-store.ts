import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { isHighlightColor } from "@/lib/highlight-colors";
import type { HighlightColor } from "@/types";

type HighlightModeState = {
  color: HighlightColor;
  on: boolean;
  setColor: (color: HighlightColor) => void;
  setOn: (on: boolean) => void;
};

type Saved = Pick<HighlightModeState, "color" | "on">;

const COLOR_KEY = "highlight-color";
const MODE_KEY = "highlight-mode-on";
export const DEFAULT_HIGHLIGHT_COLOR: HighlightColor = "#fff300";

const read = (store: () => Storage, key: string): string | null => {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
};

const write = (store: () => Storage, key: string, value: string) => {
  try {
    store().setItem(key, value);
  } catch {
    // Storage blocked or full: the setting just won't persist.
  }
};

/** Colour lives per browser (localStorage), mode per tab (sessionStorage). */
const storage: PersistStorage<Saved> = {
  getItem: () => ({
    state: {
      color: read(() => localStorage, COLOR_KEY) as HighlightColor,
      on: read(() => sessionStorage, MODE_KEY) === "1",
    },
  }),
  setItem: (_, { state }) => {
    write(() => localStorage, COLOR_KEY, state.color);
    write(() => sessionStorage, MODE_KEY, state.on ? "1" : "0");
  },
  removeItem: () => {},
};

/** Hydrated after mount (`rehydrate()`), so server and client render alike. */
export const useHighlightModeStore = create<HighlightModeState>()(
  persist(
    (set) => ({
      color: DEFAULT_HIGHLIGHT_COLOR,
      on: false,
      setColor: (color) => set({ color }),
      setOn: (on) => set({ on }),
    }),
    {
      name: "highlight-mode",
      storage,
      skipHydration: true,
      partialize: ({ color, on }) => ({ color, on }),
      merge: (saved, current) => {
        const { color, on } = (saved ?? {}) as Partial<Saved>;
        return {
          ...current,
          color: isHighlightColor(color) ? color : current.color,
          on: on === true,
        };
      },
    },
  ),
);
