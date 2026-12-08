import { getCurrentUser } from "@/lib/auth/session";
import { getCachedUser } from "@/lib/requests/cached";
import { notFound, redirect } from "next/navigation";
import { getGroupBySlugV2, getGroupDueDate } from "@/lib/requests/groups";
import { dueDateKey } from "@/lib/group-due-dates";
import { isAuthorizedUserAdmin } from "@/lib/utils";
import { GroupDueDateDashboard } from "@/components/group/due-date-dashboard";
import type { Group } from "@/types";

type Props = {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

/**
 * Each item's saved due date, read once here instead of once per row in the
 * browser (ODY-1002). Every member's row for an item holds the same date.
 */
async function readDueDates(
  group: Group,
): Promise<Record<string, string | null>> {
  const items = [
    ...(group.droplets ?? []).map((item) => ["droplet", item] as const),
    ...(group.playlists ?? []).map((item) => ["playlist", item] as const),
  ];
  const entries = await Promise.all(
    items.map(async ([kind, item]) => {
      const row = await getGroupDueDate(item, group.id);
      const date = row && "dueDate" in row && row.dueDate;
      return [dueDateKey(kind, item.id), date ? String(date) : null] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export default async function GroupDueDatesPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user?.email) redirect("/");

  const p = await searchParams;
  const groupSlug = p?.slug as string;

  const [authorizedUser, group] = await Promise.all([
    getCachedUser(user.email),
    getGroupBySlugV2(groupSlug),
  ]);
  if (!authorizedUser) redirect("/");

  if (group) {
    const isCreator = group.creator?.id === authorizedUser.id;
    const isAdmin = group.admins?.some(
      (admin) => admin.id === authorizedUser.id,
    );
    if (!isCreator && !isAdmin && !isAuthorizedUserAdmin(user.roles)) {
      notFound();
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl p-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Due Dates
        </h1>
        <p className="mt-4 text-lg leading-normal text-balance text-slate-600 dark:text-slate-300">
          Assign and manage due dates
        </p>
      </div>
      {group && (
        <GroupDueDateDashboard
          existingGroup={group}
          initialDueDates={await readDueDates(group)}
          openAssign={p?.assign === "1"}
        />
      )}
    </div>
  );
}
