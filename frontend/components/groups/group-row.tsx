import Link from "next/link";
import { UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GroupArchiveControls } from "@/components/group/group-card";
import type { GroupArchiveState } from "@/lib/group-archive";
import type { Group } from "@/types";

type Props = {
  group: Group;
  archiveState?: GroupArchiveState;
};

function creatorName(group: Group): string {
  const { creator } = group;
  if (!creator) return "unknown";
  const full = [creator.firstName, creator.lastName].filter(Boolean).join(" ");
  return full || creator.email || "unknown";
}

/**
 * One row of the Groups list: icon tile, name + meta, then Open and the
 * archive control. Render inside a `ul` panel (see PaginatedGroupsGrid).
 */
export function GroupRow({ group, archiveState }: Props) {
  const memberCount = group.members?.length ?? 0;
  const href = `/g/${group.slug}`;

  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-4">
      <div
        aria-hidden="true"
        className="bg-accent-soft text-accent-text flex h-10 w-10 items-center justify-center rounded-lg"
      >
        <UsersIcon className="h-5 w-5" />
      </div>

      <div className="min-w-0">
        <Link
          href={href}
          title={group.groupName}
          className="text-ink hover:text-accent-text block truncate font-semibold"
        >
          {group.groupName}
        </Link>
        <p className="text-muted truncate text-sm">
          {memberCount} {memberCount === 1 ? "member" : "members"} · Led by{" "}
          {creatorName(group)}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {archiveState && (
          <GroupArchiveControls group={group} archiveState={archiveState} />
        )}
        <Button
          asChild
          variant="secondary"
          size="sm"
          aria-label={`Open ${group.groupName}`}
        >
          <Link href={href}>Open</Link>
        </Button>
      </div>
    </li>
  );
}
