export type SaveOutcome = "saved" | "failed" | "dropped";
export type SaveSource = {
  status: "pending" | "saving" | "error";
  seq: number;
};
export type SaveState = {
  sources: Record<string, SaveSource>;
  savedAt: number | null;
};
export type SaveAction =
  | { type: "change"; key: string }
  | { type: "start"; key: string; seq: number }
  | {
      type: "done";
      key: string;
      seq: number;
      outcome: SaveOutcome;
      at: number;
    }
  | { type: "clear"; keys: string[] };
export type SaveSummary =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: number }
  | { kind: "error" };

export const SAVE_COPY = {
  idle: "All changes saved",
  saving: "Saving…",
  saved: "Saved",
  error: "Couldn't save",
  retry: "Retry",
  announceError: "Couldn't save your changes.",
  announceSaved: "Your changes are saved.",
} as const;

export const initialSaveState: SaveState = { sources: {}, savedAt: null };

const without = (sources: SaveState["sources"], key: string) => {
  const { [key]: _gone, ...rest } = sources;
  return rest;
};

export function saveReducer(state: SaveState, action: SaveAction): SaveState {
  const { sources } = state;
  switch (action.type) {
    case "change":
      return {
        ...state,
        sources: {
          ...sources,
          [action.key]: {
            status: "pending",
            seq: sources[action.key]?.seq ?? 0,
          },
        },
      };
    case "start":
      if (!sources[action.key]) return state;
      return {
        ...state,
        sources: {
          ...sources,
          [action.key]: { status: "saving", seq: action.seq },
        },
      };
    case "done": {
      const source = sources[action.key];
      if (!source || source.seq !== action.seq) return state;
      if (action.outcome === "failed") {
        return {
          ...state,
          sources: { ...sources, [action.key]: { ...source, status: "error" } },
        };
      }
      if (action.outcome === "dropped") {
        return { ...state, sources: without(sources, action.key) };
      }
      return {
        ...state,
        savedAt: action.at,
        sources:
          source.status === "pending" ? sources : without(sources, action.key),
      };
    }
    case "clear": {
      const next = { ...sources };
      action.keys.forEach((k) => delete next[k]);
      return { ...state, sources: next };
    }
  }
}

export function summarize(state: SaveState): SaveSummary {
  const list = Object.values(state.sources);
  if (list.some((s) => s.status === "error")) return { kind: "error" };
  if (list.length) return { kind: "saving" };
  return state.savedAt === null
    ? { kind: "idle" }
    : { kind: "saved", at: state.savedAt };
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

export const formatSavedAt = (ms: number) => timeFormat.format(ms);
