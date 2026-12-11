import Link from "next/link";
import type { AwaitingReply } from "@/lib/requests/reviews";
import { LocalTime } from "@/components/review/local-time";
import { Badge } from "@/components/ui/badge";
import {
  HIDE_ON_PHONE,
  PersonCell,
  QueueColumns,
  TABLE,
  TABLE_WRAP,
  TD,
  TH,
  TR,
  waitingText,
} from "@/components/review/review-queue-table";
import { formatName } from "@/lib/author-names";
import { cn, uppercaseFirstChar } from "@/lib/utils";

const threadsText = (n: number) =>
  `${n} ${n === 1 ? "thread" : "threads"} waiting on you`;

/** Drafts where a creator replied to the reviewer's feedback (ODY-894), in the queue's columns. */
export function AwaitingReplyList({
  rows,
  now = new Date(),
}: {
  rows: AwaitingReply[];
  now?: Date;
}) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="awaiting-reply-heading" className="mb-8">
      <h2
        id="awaiting-reply-heading"
        className="text-ink mb-3 text-lg font-semibold"
      >
        Waiting on you
      </h2>
      <div className={TABLE_WRAP}>
        <table aria-labelledby="awaiting-reply-heading" className={TABLE}>
          <QueueColumns />
          <thead className="max-sm:hidden">
            <tr>
              <th scope="col" className={TH}>
                Draft
              </th>
              <th scope="col" className={cn(TH, HIDE_ON_PHONE)}>
                Replied by
              </th>
              <th scope="col" className={cn(TH, HIDE_ON_PHONE)}>
                Last reply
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
            {rows.map((row) => {
              const meta = [
                row.type ? uppercaseFirstChar(row.type) : null,
                row.focusArea ? uppercaseFirstChar(row.focusArea) : null,
                threadsText(row.threads),
              ].filter(Boolean);
              return (
                <tr key={row.dropletId} className={TR}>
                  <td className={TD}>
                    <Link
                      href={`/draft/d/${row.slug}`}
                      className="text-fg font-semibold hover:underline"
                    >
                      {row.name}
                    </Link>
                    <p className="text-muted mt-0.5 text-xs">
                      {meta.join(" · ")}
                    </p>
                  </td>
                  <td className={cn(TD, HIDE_ON_PHONE)}>
                    <PersonCell
                      name={row.repliedBy ? formatName(row.repliedBy) : ""}
                    />
                  </td>
                  <td
                    className={cn(TD, HIDE_ON_PHONE, "text-muted tabular-nums")}
                  >
                    {row.lastReplyAt ? (
                      <LocalTime iso={row.lastReplyAt} />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={cn(TD, HIDE_ON_PHONE, "tabular-nums")}>
                    {waitingText(row.lastReplyAt, now)}
                  </td>
                  <td className={TD}>
                    <Badge variant="status" tone="changes">
                      Changes requested
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
