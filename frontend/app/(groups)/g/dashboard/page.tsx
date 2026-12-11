import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import { getCachedUserGroups } from "@/lib/requests/cached";
import { Group } from "@/types";
import { GroupsActions } from "./group-selector";
import { redirect } from "next/navigation";
import { PaginatedGroupsGrid } from "./paginated-groups-grid";
import { getGroupArchiveState, GroupArchiveState } from "@/lib/group-archive";

type GroupWithRole = {
  group: Group;
  role: "creator" | "admin" | "manager" | "member";
  archiveState: GroupArchiveState;
};

type Props = {
  searchParams:
    | Promise<{ [key: string]: string | string[] | undefined }>
    | undefined;
};

export default async function GroupsPage({ searchParams }: Props) {
  const params = await searchParams;
  if (!params) {
    redirect("/dashboard");
  }
  const user = await getCurrentUser();
  if (!user || !user.email) {
    redirect("/unauthorized");
  }

  const userId = await getAuthorizedUserId(user);
  if (!userId) {
    redirect("/unauthorized");
  }

  const allGroups = await getCachedUserGroups(userId);
  const lead: GroupWithRole[] = [];
  const joined: GroupWithRole[] = [];
  const archived: GroupWithRole[] = [];

  allGroups.forEach((group) => {
    const archiveState = getGroupArchiveState(group, userId);
    const isCreator = group.creator?.id === userId;
    const isAdmin = group.admins?.some((a) => a.id === userId) ?? false;
    const isManager = group.managers?.some((m) => m.id === userId) ?? false;
    const role: GroupWithRole["role"] = isCreator
      ? "creator"
      : isAdmin
        ? "admin"
        : isManager
          ? "manager"
          : "member";
    const entry = { group, role, archiveState };

    if (archiveState.isEffectivelyArchived) {
      archived.push(entry);
    } else if (isCreator || isAdmin) {
      // Led and joined appears once, under lead.
      lead.push(entry);
    } else {
      joined.push(entry);
    }
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 md:px-[56px] md:py-8">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-ink text-4xl leading-tight font-semibold tracking-tight">
            Groups
          </h1>
          <p className="text-muted mt-2 text-base">
            Courses and clubs that share droplets, due dates and progress.
          </p>
        </div>
        <GroupsActions />
      </div>

      <PaginatedGroupsGrid lead={lead} joined={joined} archived={archived} />
    </div>
  );
}
