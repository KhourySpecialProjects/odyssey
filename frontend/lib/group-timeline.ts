/**
 * A student's group timeline (ODY-1011): every assigned item on its due date,
 * with Figma's Due chip tones. Pure, so the timeline and tests share it.
 */
import { DateTime } from "luxon";
import { dueDateKey, type DueDateItemKind } from "@/lib/group-due-dates";

export type TimelineItem = {
  key: string;
  kind: DueDateItemKind;
  name: string;
  href: string;
  /** ISO due date, or null when it has none */
  due: string | null;
  /** When the item got its due date, for the "New" chip */
  assignedAt: string | null;
  /** The student's progress, 0–100 */
  percent: number;
};

/** Figma "Due chip": overdue is danger, due within 3 days is a warning. */
export type DueTone = "done" | "overdue" | "soon" | "default";

export const SOON_DAYS = 3;
export const NEW_DAYS = 7;

export function dueTone(
  due: DateTime | null,
  percent: number,
  now: DateTime,
): DueTone {
  if (percent >= 100) return "done";
  if (!due) return "default";
  if (due < now) return "overdue";
  if (due <= now.plus({ days: SOON_DAYS })) return "soon";
  return "default";
}

/** Assigned in the last week. */
export function isNewlyAssigned(assignedAt: string | null, now: DateTime) {
  if (!assignedAt) return false;
  const at = DateTime.fromISO(assignedAt);
  return at.isValid && at >= now.minus({ days: NEW_DAYS });
}

type Named = { id: number; name: string; slug: string };
type DueRow = {
  dueDate: unknown;
  createdAt?: string | null;
  droplet?: { id: number } | null;
  playlist?: { id: number } | null;
};

/**
 * Every droplet and playlist in the group, with the student's own due date
 * (the earliest, if there are several rows) and progress. A playlist's
 * progress is the share of its droplets the student finished.
 */
export function groupTimelineItems(
  group: {
    droplets?: Named[];
    playlists?: (Named & { droplets?: { id: number }[] })[];
  },
  rows: DueRow[],
  dropletPercent: (dropletId: number) => number,
): TimelineItem[] {
  const dueOf = new Map<string, DueRow>();
  for (const row of rows) {
    const key = row.droplet
      ? dueDateKey("droplet", row.droplet.id)
      : row.playlist
        ? dueDateKey("playlist", row.playlist.id)
        : null;
    if (!key || !row.dueDate) continue;
    const seen = dueOf.get(key);
    if (!seen || String(row.dueDate) < String(seen.dueDate)) {
      dueOf.set(key, row);
    }
  }
  const item = (
    kind: DueDateItemKind,
    { id, name, slug }: Named,
    percent: number,
  ): TimelineItem => {
    const key = dueDateKey(kind, id);
    const row = dueOf.get(key);
    return {
      key,
      kind,
      name,
      href: `/${kind === "droplet" ? "d" : "p"}/${slug}`,
      due: row ? String(row.dueDate) : null,
      assignedAt: row?.createdAt ?? null,
      percent,
    };
  };
  const playlistPercent = (droplets: { id: number }[] = []) =>
    droplets.length === 0
      ? 0
      : (droplets.filter((d) => dropletPercent(d.id) >= 100).length /
          droplets.length) *
        100;
  return [
    ...(group.droplets ?? []).map((d) =>
      item("droplet", d, dropletPercent(d.id)),
    ),
    ...(group.playlists ?? []).map((p) =>
      item("playlist", p, playlistPercent(p.droplets)),
    ),
  ];
}

export type TimelineDay = {
  /** The day, in the student's zone; null for "No due date" */
  day: DateTime | null;
  items: TimelineItem[];
};

/** Items by due day, earliest first, then the ones with no due date. */
export function timelineDays(
  items: TimelineItem[],
  zone: string,
): TimelineDay[] {
  const byDay = new Map<string, TimelineDay>();
  const undated: TimelineItem[] = [];
  for (const item of items) {
    const due = item.due ? DateTime.fromISO(item.due, { zone }) : null;
    if (!due?.isValid) {
      undated.push(item);
      continue;
    }
    const day = due.startOf("day");
    const key = day.toISODate()!;
    if (!byDay.has(key)) byDay.set(key, { day, items: [] });
    byDay.get(key)!.items.push(item);
  }
  const byName = (a: TimelineItem, b: TimelineItem) =>
    a.name.localeCompare(b.name);
  const days = [...byDay.values()]
    .sort((a, b) => +a.day! - +b.day!)
    .map((d) => ({ ...d, items: d.items.sort(byName) }));
  return undated.length > 0
    ? [...days, { day: null, items: undated.sort(byName) }]
    : days;
}
