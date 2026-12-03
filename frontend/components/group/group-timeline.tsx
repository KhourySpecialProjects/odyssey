import { Droplet as DropletIcon, ListVideo } from "lucide-react";
import { DateTime } from "luxon";
import Link from "next/link";
import { formatDueDate, relativeDays } from "@/lib/group-progress";
import {
  dueTone,
  isNewlyAssigned,
  timelineDays,
  type TimelineItem,
} from "@/lib/group-timeline";
import { cn } from "@/lib/utils";
import { DueChip } from "./due-chip";

/**
 * A student's group timeline (ODY-1011): every droplet and playlist assigned
 * to the group, on its due date, earliest first, then the ones with none.
 * Items assigned in the last week get a "New" chip.
 */
export function GroupTimeline({
  items,
  timeZone,
  now = DateTime.now().setZone(timeZone),
}: {
  items: TimelineItem[];
  /** The student's IANA zone, for days and labels */
  timeZone: string;
  now?: DateTime;
}) {
  const days = timelineDays(items, timeZone);
  const today = now.startOf("day");

  return (
    <section aria-labelledby="group-timeline" className="space-y-4">
      <h2 id="group-timeline" className="text-xl font-semibold">
        Timeline
      </h2>
      {days.length === 0 ? (
        <p className="text-ui text-muted rounded-xl border py-8 text-center">
          Nothing is assigned to this group yet.
        </p>
      ) : (
        <ol className="ml-1.5 space-y-6 border-l-2 pl-6">
          {days.map(({ day, items: dayItems }) => (
            <li key={day?.toISODate() ?? "undated"} className="relative">
              <span
                aria-hidden
                className={cn(
                  "absolute top-0.5 -left-[31px] h-3 w-3 rounded-full",
                  !day || day < today ? "bg-muted" : "bg-accent",
                )}
              />
              <h3 className="text-label text-fg font-semibold">
                {day ? (
                  <>
                    {formatDueDate(day)}{" "}
                    <span className="text-subtle font-medium">
                      · {relativeDays(day, now)}
                    </span>
                  </>
                ) : (
                  "No due date"
                )}
              </h3>
              <ul className="mt-2 space-y-2">
                {dayItems.map((item) => {
                  const due = item.due
                    ? DateTime.fromISO(item.due, { zone: timeZone })
                    : null;
                  const tone = dueTone(due, item.percent, now);
                  const Icon =
                    item.kind === "droplet" ? DropletIcon : ListVideo;
                  return (
                    <li
                      key={item.key}
                      className="bg-canvas flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-3"
                    >
                      <Icon
                        aria-hidden
                        className="text-muted h-4 w-4 shrink-0"
                      />
                      <Link
                        href={item.href}
                        className="text-ui text-fg min-w-0 flex-1 font-medium hover:underline"
                      >
                        <span className="line-clamp-1">{item.name}</span>
                      </Link>
                      {isNewlyAssigned(item.assignedAt, now) && (
                        <span className="bg-accent-soft text-accent-text text-label rounded-full px-2 font-semibold">
                          New
                        </span>
                      )}
                      {item.percent > 0 && item.percent < 100 && (
                        <span className="text-meta text-muted tabular-nums">
                          {Math.round(item.percent)}%
                        </span>
                      )}
                      {(due || tone === "done") && (
                        <DueChip due={due} tone={tone} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
