import { DateTime } from "luxon";
import { streakTimeZone } from "@/lib/streaks";
import type { DueDate } from "@/types";

export const DUE_SOON_DAYS = 7;

export type UpcomingDue = {
  id: string;
  title: string;
  href: string;
  groupName: string | null;
  dueDate: DateTime;
  /** "soon" when due within a week (shown amber) */
  tone: "soon" | "default";
};

/** The next due dates from the start of today in the student's time zone, soonest first. */
export function upcomingDueDates(
  dueDates: DueDate[],
  {
    now = DateTime.now(),
    timeZone,
    limit = 3,
  }: { now?: DateTime; timeZone?: string | null; limit?: number } = {},
): UpcomingDue[] {
  const zone = streakTimeZone(timeZone);
  const startOfToday = now.setZone(zone).startOf("day");
  const weekEnd = startOfToday.plus({ days: DUE_SOON_DAYS + 1 });

  return dueDates
    .flatMap((row, index) => {
      const item = row.droplet ?? row.playlist;
      if (!item || !row.dueDate) return [];
      const due = DateTime.fromISO(String(row.dueDate), { zone });
      if (!due.isValid || due < startOfToday) return [];
      return [
        {
          id: `${row.droplet ? "d" : "p"}-${item.id}-${row.group?.id ?? index}`,
          title: item.name,
          href: `/${row.droplet ? "d" : "p"}/${item.slug}`,
          groupName: row.group?.groupName ?? null,
          dueDate: due,
          tone: due < weekEnd ? ("soon" as const) : ("default" as const),
        },
      ];
    })
    .sort((a, b) => a.dueDate.toMillis() - b.dueDate.toMillis())
    .slice(0, limit);
}
