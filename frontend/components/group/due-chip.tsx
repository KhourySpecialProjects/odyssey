import { CircleCheck, Clock } from "lucide-react";
import type { DateTime } from "luxon";
import { formatDueDate } from "@/lib/group-progress";
import type { DueTone } from "@/lib/group-timeline";
import { cn } from "@/lib/utils";

const TONE: Record<DueTone, string> = {
  default: "text-muted",
  soon: "text-warning",
  overdue: "text-danger",
  done: "text-success",
};

/**
 * Figma "Due chip": when a group assignment is due. Due within 3 days is a
 * warning and overdue is danger; a finished one reads Done.
 */
export function DueChip({
  due,
  tone,
}: {
  due: DateTime | null;
  tone: DueTone;
}) {
  const label =
    tone === "done"
      ? "Done"
      : !due
        ? "No due date"
        : tone === "overdue"
          ? `Overdue · ${due.toFormat("LLL d")}`
          : `Due ${formatDueDate(due)}`;
  const Icon = tone === "done" ? CircleCheck : Clock;
  return (
    <span
      className={cn(
        "text-meta inline-flex items-center gap-1 font-medium whitespace-nowrap",
        TONE[tone],
      )}
    >
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}
