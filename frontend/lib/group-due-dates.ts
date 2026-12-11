import { DateTime } from "luxon";

/** Droplets and playlists share the Due dates table (ODY-1002). */
export type DueDateItemKind = "droplet" | "playlist";

/** The table's row key; droplet and playlist ids can collide. */
export const dueDateKey = (kind: DueDateItemKind, id: number) =>
  `${kind}-${id}`;

/** Whether an edited value differs from the saved ISO date (to the minute, as the picker edits). */
export function isDueDateChanged(
  saved: string | null,
  edited: DateTime | null,
): boolean {
  if (!saved || !edited) return saved !== null || edited !== null;
  const before = DateTime.fromISO(saved).startOf("minute");
  return !before.isValid || +before !== +edited.startOf("minute");
}
