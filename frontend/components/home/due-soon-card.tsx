import { DateTime } from "luxon";
import Link from "next/link";
import { upcomingDueDates } from "@/lib/home/due-soon";
import { getCachedUser, getCachedUserDueDates } from "@/lib/requests/cached";
import { cn } from "@/lib/utils";
import type { AuthorizedUser } from "@/types";
import { HomePanel } from "./home-panel";

/** The next three group due dates; a failed read hides the card. */
export async function DueSoonCard({ email }: { email: string }) {
  const user = (await getCachedUser(email)) as AuthorizedUser | null;
  if (!user?.id) return null;
  const dueDates = await getCachedUserDueDates(user.id).catch(() => null);
  if (!dueDates) return null;
  return (
    <DueSoonList
      items={upcomingDueDates(dueDates, { timeZone: user.timeZone })}
    />
  );
}

export function DueSoonList({
  items,
}: {
  items: ReturnType<typeof upcomingDueDates>;
}) {
  return (
    <HomePanel title="Due soon">
      {items.length === 0 ? (
        <p className="text-muted text-sm">
          No due dates. When a group you&apos;re in sets one, it shows up here.
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="text-ink block truncate text-sm font-medium hover:underline"
              >
                {item.title}
              </Link>
              <p className="text-meta text-muted flex items-center justify-between gap-2">
                <span className="truncate">{item.groupName}</span>
                <time
                  dateTime={item.dueDate.toISODate() ?? undefined}
                  className={cn(
                    "shrink-0 font-medium",
                    item.tone === "soon" && "text-warning",
                  )}
                >
                  {item.dueDate.toLocaleString(DateTime.DATE_MED)}
                </time>
              </p>
            </li>
          ))}
        </ul>
      )}
    </HomePanel>
  );
}
