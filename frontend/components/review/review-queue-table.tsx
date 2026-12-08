import Link from "next/link";
import { DateTime } from "luxon";
import { Badge } from "@/components/ui/badge";
import { formatName } from "@/lib/author-names";
import { cn, uppercaseFirstChar } from "@/lib/utils";
import type { Droplet } from "@/types";

const ZONE = "America/New_York";

/** When a draft was submitted: its submittedAt, else its last update (ODY-1036). */
const submittedIso = (d: Droplet) => d.submittedAt ?? d.updatedAt ?? null;

const time = (iso: string | null) =>
  iso ? DateTime.fromISO(iso).toMillis() || 0 : 0;

/** "Under a day", "1 day", "3 days". */
export function waitingText(iso: string | null, now: Date): string {
  if (!iso) return "—";
  const days = Math.floor(
    DateTime.fromJSDate(now, { zone: ZONE }).diff(
      DateTime.fromISO(iso, { zone: ZONE }),
      "days",
    ).days,
  );
  if (days < 1) return "Under a day";
  return `${days} ${days === 1 ? "day" : "days"}`;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const isEditDraft = (d: Droplet) =>
  d.originalDropletId != null || d.name.startsWith("[EDIT]");

export const HIDE_ON_PHONE = "max-sm:hidden";
export const TH =
  "text-muted h-10 bg-surface px-4 text-left text-xs font-medium whitespace-nowrap sticky top-0 z-10";
export const TD = "px-4 py-3 align-middle max-sm:block max-sm:px-4 max-sm:py-1";
export const TABLE_WRAP = "bg-raised overflow-x-auto rounded-xl border";
export const TABLE = "w-full border-collapse text-sm lg:table-fixed";
export const TR =
  "border-b last:border-b-0 max-sm:block max-sm:px-0 max-sm:py-2";

/** Shared widths so the Review page's tables line up column for column. */
export function QueueColumns() {
  return (
    <colgroup>
      <col className="lg:w-[41%]" />
      <col className="lg:w-[18%]" />
      <col className="lg:w-[13%]" />
      <col className="lg:w-[12%]" />
      <col className="lg:w-[16%]" />
    </colgroup>
  );
}

/** Avatar initials and a name, or a dash when there's no one. */
export function PersonCell({ name }: { name: string }) {
  if (!name) return <span className="text-muted">—</span>;
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="bg-avatar-brand-bg text-avatar-brand-fg flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium"
      >
        {initials(name)}
      </span>
      <span className="text-fg">{name}</span>
    </span>
  );
}

/** Submitted drafts as a table, newest submission first (ODY-1036). */
export function ReviewQueueTable({
  drafts,
  now = new Date(),
  labelledBy,
}: {
  drafts: Droplet[];
  now?: Date;
  /** Id of the heading that names this table. */
  labelledBy?: string;
}) {
  const rows = [...drafts].sort(
    (a, b) => time(submittedIso(b)) - time(submittedIso(a)),
  );

  return (
    <div className={TABLE_WRAP}>
      <table aria-labelledby={labelledBy} className={TABLE}>
        <QueueColumns />
        <thead className="max-sm:hidden">
          <tr>
            <th scope="col" className={TH}>
              Draft
            </th>
            <th scope="col" className={cn(TH, HIDE_ON_PHONE)}>
              Submitted by
            </th>
            <th scope="col" className={cn(TH, HIDE_ON_PHONE)}>
              Submitted
            </th>
            <th scope="col" className={cn(TH, HIDE_ON_PHONE)}>
              Waiting
            </th>
            <th scope="col" className={TH}>
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const iso = submittedIso(d);
            const who = d.submittedBy ? formatName(d.submittedBy) : "";
            const lessons = d.lessons?.length ?? 0;
            const meta = [
              uppercaseFirstChar(d.type || "droplet"),
              d.focusArea ? uppercaseFirstChar(d.focusArea) : null,
              `${lessons} ${lessons === 1 ? "lesson" : "lessons"}`,
              isEditDraft(d) ? "live copy edit" : null,
            ].filter(Boolean);
            return (
              <tr key={d.id} className={TR}>
                <td className={TD}>
                  <Link
                    href={`/draft/d/${d.slug}`}
                    className="text-fg font-semibold hover:underline"
                  >
                    {d.name}
                  </Link>
                  <p className="text-muted mt-0.5 text-xs">
                    {meta.join(" · ")}
                  </p>
                </td>
                <td className={cn(TD, HIDE_ON_PHONE)}>
                  <PersonCell name={who} />
                </td>
                <td
                  className={cn(TD, HIDE_ON_PHONE, "text-muted tabular-nums")}
                >
                  {iso
                    ? DateTime.fromISO(iso, { zone: ZONE }).toFormat(
                        "LLL d, yyyy",
                      )
                    : "—"}
                </td>
                <td className={cn(TD, HIDE_ON_PHONE, "tabular-nums")}>
                  {waitingText(iso, now)}
                </td>
                <td className={TD}>
                  <Badge variant="status" tone="review">
                    In review
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ReviewQueueSkeleton() {
  return (
    <div
      className="bg-raised overflow-hidden rounded-xl border"
      data-testid="review-queue-skeleton"
    >
      <div className="bg-surface h-10 border-b" />
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex animate-pulse items-center gap-4 border-b px-4 py-3 last:border-b-0"
        >
          <div className="bg-subtle h-8 flex-1 rounded-md" />
          <div className="bg-subtle h-6 w-24 rounded-md max-sm:hidden" />
          <div className="bg-subtle h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
