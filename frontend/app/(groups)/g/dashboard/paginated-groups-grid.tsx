"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { IconUsers } from "@tabler/icons-react";
import { PlusIcon } from "lucide-react";
import { Group } from "@/types";
import { GroupRow } from "@/components/groups/group-row";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { GroupArchiveState } from "@/lib/group-archive";
import { useCanCreateGroup } from "./group-selector";

/** Rows per page across the two active sections combined. */
const GROUPS_PER_PAGE = 12;

type GroupWithRole = {
  group: Group;
  role: "creator" | "admin" | "manager" | "member";
  archiveState: GroupArchiveState;
};

type Props = {
  /** Groups you lead (admin or creator), not archived. */
  lead: GroupWithRole[];
  /** Groups you're in (manager or member), not archived. */
  joined: GroupWithRole[];
  archived: GroupWithRole[];
};

function Section({
  id,
  title,
  items,
}: {
  id: string;
  title: string;
  items: GroupWithRole[];
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mb-8">
      <h2 id={id} className="text-ink mb-3 text-lg font-semibold">
        {title}
      </h2>
      <div className="bg-raised overflow-hidden rounded-xl border shadow-xs">
        <ul className="divide-y">
          {items.map(({ group, archiveState }) => (
            <GroupRow
              key={`group-${group.id}`}
              group={group}
              archiveState={archiveState}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * The Groups list (ODY-1038). Name kept from the old card grid; it now renders
 * "Groups you lead", "Groups you're in" and a collapsed "Archived" panel as
 * rows. Pagination covers lead + joined together, 12 rows per page.
 */
export function PaginatedGroupsGrid({ lead, joined, archived }: Props) {
  const [currentPage, setCurrentPage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);
  const canCreate = useCanCreateGroup();

  const active = [...lead, ...joined];
  const totalPages = Math.ceil(active.length / GROUPS_PER_PAGE);
  // Clamp so a shrinking list (e.g. after Refresh) can never strand the view
  // on an empty page, and persist it so a later refresh doesn't jump back.
  const safePage = Math.min(currentPage, Math.max(totalPages, 1));
  if (safePage !== currentPage) {
    setCurrentPage(safePage);
  }
  const start = (safePage - 1) * GROUPS_PER_PAGE;
  const visible = new Set(
    active.slice(start, start + GROUPS_PER_PAGE).map((g) => g.group.id),
  );

  if (active.length === 0 && archived.length === 0) {
    const action: ReactNode = (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/explore">Browse Explore</Link>
        </Button>
        {canCreate && (
          <Button asChild size="sm" after={<PlusIcon />}>
            <Link href="/g/management">Create group</Link>
          </Button>
        )}
      </div>
    );
    return (
      <EmptyState
        icon={<IconUsers className="text-muted h-7 w-7" stroke={1.5} />}
        title="You're not in any groups yet"
        action={action}
      />
    );
  }

  return (
    <>
      <Section
        id="groups-lead"
        title="Groups you lead"
        items={lead.filter((g) => visible.has(g.group.id))}
      />
      <Section
        id="groups-in"
        title="Groups you're in"
        items={joined.filter((g) => visible.has(g.group.id))}
      />
      <AdminPagination
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        variant="standalone"
      />

      {archived.length > 0 && (
        <div className="mt-4">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={showArchived}
            aria-controls="groups-archived"
            onClick={() => setShowArchived((v) => !v)}
          >
            Show archived ({archived.length})
          </Button>
          {showArchived && (
            <div id="groups-archived" className="mt-3">
              <Section
                id="groups-archived-heading"
                title="Archived"
                items={archived}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
