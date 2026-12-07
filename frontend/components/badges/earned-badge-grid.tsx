import Link from "next/link";
import { DropletBadge } from "@/components/badges/droplet-badge";
import type { EarnedBadgeItem } from "@/lib/badges/earned-list";

/** The grid of earned badges, each linking to its droplet. */
export function EarnedBadgeGrid({ items }: { items: EarnedBadgeItem[] }) {
  return (
    <ul className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <li key={item.dropletId}>
          <Link
            href={`/d/${item.slug}`}
            className="flex flex-col items-center gap-2 text-center"
          >
            <DropletBadge
              size="md"
              title={item.title}
              emblemSvg={item.emblemSvg}
            />
            <span className="text-foreground text-sm font-medium">
              {item.name}
            </span>
            {item.finishedAt && (
              <time
                dateTime={item.finishedAt}
                className="text-muted-foreground text-xs"
              >
                {new Date(item.finishedAt).toLocaleDateString("en-US", {
                  dateStyle: "medium",
                  timeZone: "UTC",
                })}
              </time>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
