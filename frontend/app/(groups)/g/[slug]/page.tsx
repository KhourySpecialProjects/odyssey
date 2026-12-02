import { getCurrentUser } from "@/lib/auth/session";
import { getCachedUser } from "@/lib/requests/cached";
import { getGroupBySlugV2 } from "@/lib/requests/groups";
import { notFound } from "next/navigation";
import { MemberList } from "@/components/group/member-list";
import { ContentSection } from "@/components/group/content-section";
import { GroupHeader } from "@/components/group/group-header";
import { Separator } from "@/components/ui/separator";
import createDOMPurifier from "isomorphic-dompurify";
import { GroupDashboard } from "@/components/group/group-management-dashboard";
import { isAuthorizedUserAdmin } from "@/lib/utils";
import DueDateAnnouncements from "@/components/group/due-date-announcements";
import { getGroupDueDates, getUserDueDates } from "@/lib/requests/groups";
import { GroupTimeline } from "@/components/group/group-timeline";
import { groupTimelineItems } from "@/lib/group-timeline";
import { userTimeZone } from "@/lib/time-zones";
import { getEnrollmentsForGroupMembers } from "@/lib/requests/enrollment";
import { getVoyageEnrollmentsForGroupMembers } from "@/lib/requests/voyage-enrollment";
import { enrollmentProgressPercent } from "@/lib/enrollment-completion";
import { AuthorizedUser, DueDate } from "@/types";
import { DateTime } from "luxon";

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

export default async function GroupDetailPage({ params }: Props) {
  const user = await getCurrentUser();
  if (!user?.email) return null;

  const p = await params;
  const [authorizedUser, group] = await Promise.all([
    getCachedUser(user.email),
    getGroupBySlugV2(p?.slug),
  ]);
  if (!authorizedUser) return null;
  if (!group) {
    return notFound();
  }

  const isCreator = group.creator?.id === authorizedUser.id;
  const canEdit = isCreator || isAuthorizedUserAdmin(user.roles);

  const isMember =
    group.members?.some((member) => member.id === authorizedUser.id) ?? false;
  // A member's own due dates have no cutoff, so the timeline shows past ones too
  const [dueDates, myDueDates] = await Promise.all([
    getGroupDueDates(group),
    isMember
      ? getUserDueDates(authorizedUser.id, {
          groupId: group.id,
          fields: ["createdAt"],
        })
      : Promise.resolve([]),
  ]);

  const filteredDueDates = dueDates.reduce(
    (acc, curr) => {
      if (!curr.dueDate) return acc;

      const itemId = curr.droplet?.id || curr.playlist?.id;
      const itemType = curr.droplet ? "droplet" : "playlist";
      const key = `${itemType}-${itemId}`;

      if (!acc[key] || new Date(curr.dueDate) < new Date(acc[key].dueDate)) {
        acc[key] = curr;
      }
      return acc;
    },
    {} as Record<string, (typeof dueDates)[0]>,
  );

  const uniqueDueDates = Object.values(filteredDueDates);
  const getDaysUntil = (dueDate: DueDate) => {
    let daysUntil = "0";
    if (dueDate && dueDate.dueDate !== "") {
      const dueDateObject = DateTime.fromISO(dueDate.dueDate);
      const today = DateTime.local().startOf("day");
      const diffDays = dueDateObject.startOf("day").diff(today, "days").days;
      daysUntil = String(Math.ceil(diffDays));
    }
    return daysUntil;
  };

  const processedDueDates = uniqueDueDates.filter((dueDate) => {
    return Number(getDaysUntil(dueDate)) >= 0;
  });

  let sortedMembers: AuthorizedUser[] = [];
  const completionStatuses: Record<
    string,
    { completionPercentage: number; completionDate: Date | undefined }
  > = {};
  const voyageStatuses: Record<string, { completionPercentage: number }> = {};

  const voyageDropletIds =
    group.voyages?.flatMap(
      (v) =>
        v.voyage_nodes?.flatMap(
          (n) => n.playlist?.droplets?.map((d) => d.id) || [],
        ) || [],
    ) || [];

  const allDropletIds = [
    ...new Set([
      ...(group.droplets?.map((d) => d.id) || []),
      ...(group.playlists?.flatMap((p) => p.droplets?.map((d) => d.id) || []) ||
        []),
      ...voyageDropletIds,
    ]),
  ];

  const voyageIds = group.voyages?.map((v) => v.id) || [];

  if (group.members && (allDropletIds.length > 0 || voyageIds.length > 0)) {
    sortedMembers = [...group.members].sort((a, b) => {
      const aValue = a.lastName || a.email;
      const bValue = b.lastName || b.email;
      return aValue.localeCompare(bValue);
    });

    try {
      const memberIds = sortedMembers.map((m) => m.id);

      const [allEnrollments, voyageEnrollments] = await Promise.all([
        allDropletIds.length > 0
          ? getEnrollmentsForGroupMembers(memberIds, allDropletIds)
          : Promise.resolve([]),
        voyageIds.length > 0
          ? getVoyageEnrollmentsForGroupMembers(memberIds, voyageIds)
          : Promise.resolve([]),
      ]);

      allEnrollments.forEach((enrollment) => {
        if (!enrollment.droplet || !enrollment.authorizedUser) return;

        const memberId = enrollment.authorizedUser.id;
        const percentCompleted = enrollmentProgressPercent(enrollment);

        const key = `${memberId}-${enrollment.droplet.id}`;
        if (!completionStatuses[key]) {
          completionStatuses[key] = {
            completionPercentage: 0,
            completionDate: undefined,
          };
        }

        // A member can have two enrollments for one droplet; keep the most complete.
        completionStatuses[key].completionPercentage = Math.max(
          completionStatuses[key].completionPercentage,
          percentCompleted,
        );
        if (enrollment.completionDate) {
          completionStatuses[key].completionDate = enrollment.completionDate;
        }
      });

      voyageEnrollments.forEach((enrollment) => {
        if (!enrollment.authorizedUser || !enrollment.voyage) return;
        const key = `${enrollment.authorizedUser.id}-${enrollment.voyage.id}`;
        voyageStatuses[key] = {
          completionPercentage: enrollment.completionPercentage ?? 0,
        };
      });
    } catch (error) {
      console.error("Error fetching completion statuses:", error);
    }
  }

  // ODY-1011: every assigned item on the member's own due dates and progress
  const timelineItems = isMember
    ? groupTimelineItems(
        group,
        myDueDates,
        (dropletId) =>
          completionStatuses[`${authorizedUser.id}-${dropletId}`]
            ?.completionPercentage ?? 0,
      )
    : [];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 p-8">
      {canEdit && <GroupHeader group={group} canEdit={canEdit} />}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8">
          <div>
            <h2 className="mb-4 text-xl font-semibold">Group Leadership</h2>
            <div className="space-y-6">
              <MemberList
                title="Creator"
                members={group.creator ? [group.creator] : []}
                variant="creator"
              />
              <MemberList
                title="Administrators"
                members={group.admins || []}
                variant="admin"
              />
              {/* <MemberList
                title="Managers"
                members={group.managers || []}
                variant="manager"
              /> */}
            </div>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold">Group Details</h2>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-slate-500 dark:text-slate-100">Semester</dt>
                <dd className="font-medium dark:text-slate-400">
                  {group.semester}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-100">
                  Total Members
                </dt>
                <dd className="font-medium dark:text-slate-400">
                  {group.members?.length || 0}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <ContentSection
            title="Group Description"
            content={createDOMPurifier.sanitize(
              group.description || "No Description Provided.",
            )}
          />
          {isMember ? (
            <>
              <Separator />
              <GroupTimeline
                items={timelineItems}
                timeZone={userTimeZone(authorizedUser.timeZone)}
              />
            </>
          ) : (
            dueDates &&
            processedDueDates.length > 0 && (
              <>
                <Separator />
                <DueDateAnnouncements
                  dueDates={processedDueDates}
                  data-testid="due-date-announcements"
                />
              </>
            )
          )}
        </div>
      </div>

      <Separator />

      <GroupDashboard
        group={group}
        canEdit={canEdit}
        authUser={authorizedUser}
        dueDates={dueDates}
        statuses={completionStatuses}
        voyageStatuses={voyageStatuses}
        data-testid="group-edit-controls"
      />
    </div>
  );
}
