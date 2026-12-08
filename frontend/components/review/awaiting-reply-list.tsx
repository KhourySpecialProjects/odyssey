import Link from "next/link";
import type { AwaitingReply } from "@/lib/requests/reviews";
import { LocalTime } from "@/components/review/local-time";
import { Badge } from "@/components/ui/badge";
import { HIDE_ON_PHONE, TD, TH } from "@/components/review/review-queue-table";
import { cn } from "@/lib/utils";

const threadsText = (n: number) =>
  `${n} ${n === 1 ? "thread" : "threads"} waiting on you`;

/** Drafts where a creator replied to the reviewer's feedback (ODY-894), styled like the queue table. */
export function AwaitingReplyList({ rows }: { rows: AwaitingReply[] }) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="awaiting-reply-heading" className="mb-8">
      <h2
        id="awaiting-reply-heading"
        className="text-ink mb-3 text-lg font-semibold"
      >
        Waiting on you
      </h2>
      <div className="bg-raised overflow-x-auto rounded-xl border">
        <table className="w-full border-collapse text-sm">
          <thead className="max-sm:hidden">
            <tr>
              <th scope="col" className={TH}>
                Draft
              </th>
              <th scope="col" className={TH}>
                Last reply
              </th>
              <th scope="col" className={TH}>
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.dropletId}
                className="border-b last:border-b-0 max-sm:block max-sm:px-0 max-sm:py-2"
              >
                <td className={TD}>
                  <Link
                    href={`/draft/d/${row.slug}`}
                    className="text-fg font-semibold hover:underline"
                  >
                    {row.name}
                  </Link>
                  <p className="text-muted mt-0.5 text-xs">
                    {threadsText(row.threads)}
                  </p>
                </td>
                <td
                  className={cn(
                    TD,
                    "text-muted tabular-nums",
                    !row.lastReplyAt && HIDE_ON_PHONE,
                  )}
                >
                  {row.lastReplyAt ? (
                    <>
                      <span className="sm:hidden">Last reply </span>
                      <LocalTime iso={row.lastReplyAt} />
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={TD}>
                  <Badge variant="status" tone="changes">
                    Reply waiting
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
