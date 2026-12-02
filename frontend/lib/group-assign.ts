/**
 * Picking items for a group's "+ Assign" dialog (ODY-1010): what a search and
 * a focus-area filter keep, without what the group already has.
 */
import type { DateTime } from "luxon";
import { dueDateKey, type DueDateItemKind } from "@/lib/group-due-dates";
import type { Droplet, FocusArea, Playlist } from "@/types";

export type FocusFilter = "all" | FocusArea;

/** An item picked in the dialog, with its due date (null for none). */
export type AssignPick =
  | { kind: "droplet"; item: Droplet; due: DateTime | null }
  | { kind: "playlist"; item: Playlist; due: DateTime | null };

type Assignable = {
  id: number;
  name: string;
  focusArea?: FocusArea | null;
  droplets?: { focusArea?: FocusArea | null }[] | null;
};

/** A droplet's focus area, or every focus area among a playlist's droplets. */
const focusAreas = (item: Assignable): (FocusArea | null | undefined)[] =>
  item.droplets ? item.droplets.map((d) => d.focusArea) : [item.focusArea];

/**
 * The items whose name contains the search (ignoring case) and that match the
 * focus area, minus `exclude` (dueDateKey keys), A–Z. A playlist matches a
 * focus area when any of its droplets has it.
 */
export function assignable<T extends Assignable>(
  kind: DueDateItemKind,
  items: T[],
  {
    query,
    focus,
    exclude,
  }: { query: string; focus: FocusFilter; exclude: Set<string> },
): T[] {
  const needle = query.trim().toLowerCase();
  return items
    .filter((item) => !exclude.has(dueDateKey(kind, item.id)))
    .filter((item) => item.name.toLowerCase().includes(needle))
    .filter((item) => focus === "all" || focusAreas(item).includes(focus))
    .sort((a, b) => a.name.localeCompare(b.name));
}
