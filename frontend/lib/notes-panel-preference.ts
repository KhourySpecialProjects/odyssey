// The learner's last choice for the lesson notes panel. localStorage can throw
// (private windows, blocked site data), so every access is wrapped.
const KEY = "odyssey:notes-panel";

export type NotesPanelChoice = "open" | "closed";

export function readNotesPanelChoice(): NotesPanelChoice | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "open" || value === "closed" ? value : null;
  } catch {
    return null;
  }
}

export function writeNotesPanelChoice(choice: NotesPanelChoice) {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // Not remembered; the panel still works
  }
}

/** A saved choice wins; otherwise the panel starts open only when there are notes. */
export function notesPanelStartsOpen(noteCount: number): boolean {
  const choice = readNotesPanelChoice();
  return choice ? choice === "open" : noteCount > 0;
}
