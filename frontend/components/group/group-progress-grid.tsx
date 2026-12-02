"use client";

import { AuthorizedUser, Droplet, DueDate, Playlist, Voyage } from "@/types";
import { VoyageNode } from "@/types";
import React, { useMemo, useState } from "react";
import { DateTime } from "luxon";
import {
  ChevronDown,
  CircleCheck,
  CircleDashed,
  Download,
  Search,
  TriangleAlert,
} from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { toast } from "sonner";
import {
  averageProgress,
  cellState,
  filterMembers,
  focusColumn,
  formatDueDate,
  isDueSoon,
  matchesSearch,
  progressBuckets,
  relativeDays,
  sortMembers,
  type ProgressBuckets,
  type ProgressFilter,
  type ProgressSort,
} from "@/lib/group-progress";
import { dueDateKey } from "@/lib/group-due-dates";
import { cn, getInitials } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface GroupProgressGridProps {
  group: {
    id: number;
    groupName: string;
    slug: string;
    description?: string;
    isArchived: boolean;
    members?: AuthorizedUser[];
    droplets?: Droplet[];
    playlists?: Playlist[];
    voyages?: Voyage[];
  };
  statuses: Record<
    string,
    { completionPercentage: number; completionDate: Date | undefined }
  >;
  voyageStatuses?: Record<string, { completionPercentage: number }>;
  /** The group's due-date rows, one per member per item */
  dueDates?: DueDate[];
  /** The viewer, whose row is highlighted */
  currentUserId?: number;
  /** IANA zone the due dates are shown in */
  timeZone?: string;
}

/** One progress column: a droplet, or a voyage's playlist node. */
type ProgressColumn = {
  id: number;
  label: string;
  due: DateTime | null;
  percent: (member: AuthorizedUser) => number;
};

const FILTERS: { value: ProgressFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "behind", label: "Behind" },
  { value: "notStarted", label: "Not started" },
  { value: "finished", label: "Finished" },
];
const SORT_LABEL: Record<ProgressSort, string> = {
  behind: "Behind first",
  name: "Name",
};
const AVATAR_TINTS = [
  "bg-avatar-brand-bg text-avatar-brand-fg",
  "bg-avatar-indigo-bg text-avatar-indigo-fg",
  "bg-avatar-emerald-bg text-avatar-emerald-fg",
  "bg-avatar-amber-bg text-avatar-amber-fg",
];

/** Figma "Progress summary": how far the group is on the item due next. */
function ProgressSummary({
  title,
  buckets,
}: {
  title: string;
  buckets: ProgressBuckets;
}) {
  const segments = [
    { label: "finished", count: buckets.done, cls: "bg-success-icon" },
    { label: "in progress", count: buckets.inProgress, cls: "bg-accent" },
    { label: "not started", count: buckets.notStarted, cls: "bg-muted" },
  ];
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const summary = segments.map((s) => `${s.count} ${s.label}`).join(", ");
  return (
    <section className="bg-canvas space-y-3 rounded-xl border px-5 py-4">
      <h3 className="text-ui text-fg font-semibold">{title}</h3>
      <div
        role="img"
        aria-label={`${title}: ${summary}`}
        className="flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        {total === 0 ? (
          <div className="bg-muted h-full flex-1" />
        ) : (
          segments.map(
            (s) =>
              s.count > 0 && (
                <div
                  key={s.label}
                  className={cn("h-full min-w-px basis-0", s.cls)}
                  style={{ flexGrow: s.count }}
                />
              ),
          )
        )}
      </div>
      <ul
        aria-hidden="true"
        className="text-meta text-muted flex flex-wrap gap-4 font-medium"
      >
        <li className="flex items-center gap-1.5">
          <span className="bg-success-icon h-2 w-2 rounded-full" />
          {buckets.done} finished
        </li>
        <li className="flex items-center gap-1.5">
          <span className="bg-accent h-2 w-2 rounded-full" />
          {buckets.inProgress} in progress
        </li>
        <li className="text-warning flex items-center gap-1.5">
          <TriangleAlert className="h-3 w-3" />
          {buckets.notStarted} not started
        </li>
      </ul>
    </section>
  );
}

/** Figma "Progress cell": not started (due soon), not started, part way, done. */
function ProgressCell({ pct, dueSoon }: { pct: number; dueSoon: boolean }) {
  const state = cellState(pct, dueSoon);
  if (state === "done") {
    return (
      <span className="text-meta text-success flex items-center gap-2 font-medium">
        <CircleCheck aria-hidden className="text-success-icon h-3.5 w-3.5" />
        Done
      </span>
    );
  }
  if (state === "progress") {
    return (
      <span className="flex items-center gap-2">
        <span
          aria-hidden
          className="bg-muted h-1 w-9 shrink-0 overflow-hidden rounded-full"
        >
          <span
            className="bg-accent block h-full rounded-full"
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="text-meta text-accent-text font-medium tabular-nums">
          {Math.round(pct)}%
        </span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        "text-meta flex items-center gap-2",
        state === "notStarted" ? "text-warning font-medium" : "text-subtle",
      )}
    >
      {state === "notStarted" ? (
        <TriangleAlert aria-hidden className="h-3.5 w-3.5" />
      ) : (
        <CircleDashed aria-hidden className="h-3 w-3" />
      )}
      Not started
    </span>
  );
}

/**
 * Figma "Member table": members × items with an Overall column; 40px rows.
 * It's as tall as the screen, and scrolls both ways inside itself so the
 * header row and the member column stay in view.
 */
function ProgressTable({
  columns,
  members,
  memberLabel,
  currentUserId,
  now,
}: {
  columns: ProgressColumn[];
  members: AuthorizedUser[];
  memberLabel: (member: AuthorizedUser) => string;
  currentUserId?: number;
  now: DateTime;
}) {
  const headCls =
    "bg-surface text-label text-fg sticky top-0 border-b px-4 py-2.5 text-left align-bottom font-semibold";
  return (
    <div className="bg-canvas max-h-[calc(100dvh-6rem)] overflow-auto rounded-xl border">
      <table className="w-full border-separate border-spacing-0">
        <thead>
          <tr>
            <th className={cn(headCls, "left-0 z-20 min-w-60")}>Member</th>
            {columns.map((column) => (
              <th key={column.id} className={cn(headCls, "z-10 min-w-52")}>
                <span className="line-clamp-1" title={column.label}>
                  {column.label}
                </span>
                <span className="text-subtle block font-medium">
                  {column.due
                    ? `Due ${formatDueDate(column.due)}`
                    : "No due date"}
                </span>
              </th>
            ))}
            <th className={cn(headCls, "z-10 w-24 text-right")}>Overall</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const isMe = member.id === currentUserId;
            const name = memberLabel(member);
            const percents = columns.map((column) => column.percent(member));
            const rowBg = isMe ? "bg-accent-soft" : "bg-canvas";
            const cellCls = cn(
              "h-10 border-b px-4 py-2 group-last:border-b-0",
              rowBg,
            );
            return (
              <tr
                key={member.id}
                className="group"
                aria-current={isMe || undefined}
              >
                <th
                  scope="row"
                  title={member.email}
                  className={cn(cellCls, "sticky left-0 z-10 text-left")}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden
                      className={cn(
                        "text-label flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-semibold",
                        AVATAR_TINTS[member.id % AVATAR_TINTS.length],
                      )}
                    >
                      {getInitials(name).slice(0, 2)}
                    </span>
                    <span className="text-ui text-fg line-clamp-1 font-normal">
                      {name}
                    </span>
                    {isMe && <span className="sr-only"> (you)</span>}
                  </span>
                </th>
                {columns.map((column, i) => (
                  <td key={column.id} className={cellCls}>
                    <ProgressCell
                      pct={percents[i]}
                      dueSoon={isDueSoon(column.due, now)}
                    />
                  </td>
                ))}
                <td
                  className={cn(
                    cellCls,
                    "text-ui text-fg text-right font-semibold tabular-nums",
                  )}
                >
                  {Math.round(averageProgress(percents))}%
                </td>
              </tr>
            );
          })}
          {members.length === 0 && (
            <tr>
              <td
                colSpan={columns.length + 2}
                className="text-ui text-muted px-4 py-8 text-center"
              >
                No members match.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function GroupProgressGrid({
  group,
  statuses,
  dueDates,
  currentUserId,
  timeZone,
}: GroupProgressGridProps) {
  const [selectedValue, setSelectedValue] = useState<string>("all");
  const [sort, setSort] = useState<ProgressSort>("behind");
  const [filter, setFilter] = useState<ProgressFilter>("all");
  const [query, setQuery] = useState("");

  const sortedMembers = useMemo(() => {
    if (!group.members) return [];
    return [...group.members].sort((a, b) => {
      const aValue = a.lastName || a.email;
      const bValue = b.lastName || b.email;
      return aValue.localeCompare(bValue);
    });
  }, [group.members]);

  const hasDroplets = (group.droplets?.length ?? 0) > 0;
  const hasVoyages = (group.voyages?.length ?? 0) > 0;

  // Determine if the selected value is a voyage
  const selectedVoyage = useMemo(() => {
    if (!selectedValue.startsWith("voyage-")) return null;
    const voyageId = parseInt(selectedValue.replace("voyage-", ""), 10);
    return group.voyages?.find((v) => v.id === voyageId) || null;
  }, [selectedValue, group.voyages]);

  const isShowingVoyage = selectedVoyage !== null;

  // "All" droplets: loose, then playlist, then voyage, each listed once
  const allDroplets = useMemo(() => {
    const seen = new Set<number>();
    const result: Droplet[] = [];
    const addDroplets = (droplets: Droplet[] = []) => {
      for (const d of droplets) {
        if (!seen.has(d.id)) {
          seen.add(d.id);
          result.push(d);
        }
      }
    };
    addDroplets(group.droplets);
    (group.playlists || []).forEach((p) => addDroplets(p.droplets));
    (group.voyages || []).forEach((v) => {
      (v.voyage_nodes || [])
        .filter(
          (n: VoyageNode) => n.nodeType === "playlist" && n.playlist?.droplets,
        )
        .sort((a: VoyageNode, b: VoyageNode) => a.orderIndex - b.orderIndex)
        .forEach((n: VoyageNode) => addDroplets(n.playlist!.droplets));
    });
    return result;
  }, [group.droplets, group.playlists, group.voyages]);

  // Each item's earliest due date; rows repeat it once per member
  const dueByKey = useMemo(() => {
    const map = new Map<string, DateTime>();
    for (const row of dueDates ?? []) {
      const key = row.droplet
        ? dueDateKey("droplet", row.droplet.id)
        : row.playlist
          ? dueDateKey("playlist", row.playlist.id)
          : null;
      if (!key || !row.dueDate) continue;
      const date = DateTime.fromISO(String(row.dueDate), { zone: timeZone });
      if (!date.isValid) continue;
      const seen = map.get(key);
      if (!seen || date < seen) map.set(key, date);
    }
    return map;
  }, [dueDates, timeZone]);

  /** A droplet's own due date, or else its playlist's. */
  const dropletDue = (droplet: Droplet): DateTime | null => {
    const own = dueByKey.get(dueDateKey("droplet", droplet.id));
    if (own) return own;
    const fromPlaylists = (group.playlists ?? [])
      .filter((p) => p.droplets?.some((d) => d.id === droplet.id))
      .map((p) => dueByKey.get(dueDateKey("playlist", p.id)))
      .filter((date): date is DateTime => !!date)
      .sort((a, b) => +a - +b);
    return fromPlaylists[0] ?? null;
  };

  const selectedPlaylist =
    isShowingVoyage || selectedValue === "all"
      ? undefined
      : group.playlists?.find((playlist) => playlist.name === selectedValue);

  // Droplet view
  const getDisplayedDroplets = () => {
    if (isShowingVoyage) return [];
    if (selectedValue === "all") return allDroplets;
    return selectedPlaylist?.droplets || [];
  };

  const displayedDroplets = getDisplayedDroplets();

  // Voyage view
  const voyagePlaylistNodes = useMemo(() => {
    if (!selectedVoyage) return [];
    return (selectedVoyage.voyage_nodes || [])
      .filter(
        (node: VoyageNode) => node.nodeType === "playlist" && node.playlist,
      )
      .sort((a: VoyageNode, b: VoyageNode) => a.orderIndex - b.orderIndex);
  }, [selectedVoyage]);

  const getCompletionStatus = (memberId: number, dropletId: number) => {
    const key = `${memberId}-${dropletId}`;
    const status = statuses[key];
    if (!status) return 0;
    return Math.floor(status.completionPercentage * 100) / 100 || 0;
  };

  const getMemberLabel = (member: AuthorizedUser) =>
    member.firstName || member.lastName
      ? `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim()
      : member.email;

  const getPlaylistCompletion = (memberId: number, node: VoyageNode) => {
    const dropletIds = node.playlist?.droplets?.map((d) => d.id) || [];
    if (dropletIds.length === 0) return 0;
    let completed = 0;
    for (const did of dropletIds) {
      const s = statuses[`${memberId}-${did}`];
      if (s && s.completionPercentage >= 100) completed++;
    }
    return Math.round((completed / dropletIds.length) * 100);
  };

  const exportGridToExcel = async () => {
    try {
      if (sortedMembers) {
        // Loaded on demand so the spreadsheet library isn't in the page bundle
        const XLSX = await import("xlsx-js-style");
        const headers: string[] = [];
        const exportDroplets = displayedDroplets;
        exportDroplets.forEach((droplet) => {
          headers.push(`${droplet.name}`);
          headers.push("Completion Date");
        });

        const exportVoyages =
          selectedValue === "all"
            ? group.voyages || []
            : selectedVoyage
              ? [selectedVoyage]
              : [];
        const exportVoyageNodes: { voyage: Voyage; node: VoyageNode }[] = [];
        exportVoyages.forEach((voyage) => {
          (voyage.voyage_nodes || [])
            .filter((n: VoyageNode) => n.nodeType === "playlist" && n.playlist)
            .sort((a: VoyageNode, b: VoyageNode) => a.orderIndex - b.orderIndex)
            .forEach((node: VoyageNode) => {
              exportVoyageNodes.push({ voyage, node });
              headers.push(
                `${voyage.name} - ${node.playlist?.name || node.label}`,
              );
            });
        });

        const rows = sortedMembers.map((member) => {
          const row: (string | number)[] = [];
          const memberName =
            member.firstName && member.lastName
              ? `${member.firstName} ${member.lastName}`
              : "N/A";
          row.push(member.email, memberName);

          exportDroplets.forEach((droplet) => {
            const key = `${member.id}-${droplet.id}`;
            const status = statuses[key];
            if (status) {
              row.push(status.completionPercentage);
              if (
                status.completionPercentage === 100 &&
                status.completionDate
              ) {
                const completionDate = new Date(status.completionDate);
                const month = (completionDate.getMonth() + 1)
                  .toString()
                  .padStart(2, "0");
                const day = completionDate
                  .getDate()
                  .toString()
                  .padStart(2, "0");
                const year = completionDate.getFullYear();
                const hours = completionDate
                  .getHours()
                  .toString()
                  .padStart(2, "0");
                const minutes = completionDate
                  .getMinutes()
                  .toString()
                  .padStart(2, "0");
                row.push(`${month}/${day}/${year} ${hours}:${minutes}`);
              } else {
                row.push("");
              }
            } else {
              row.push(0, "");
            }
          });

          exportVoyageNodes.forEach(({ node }) => {
            row.push(getPlaylistCompletion(member.id, node));
          });

          return row;
        });

        const curDate = new Date();
        const hours = curDate.getHours().toString().padStart(2, "0");
        const minutes = curDate.getMinutes().toString().padStart(2, "0");

        const data = [
          [
            `Recorded on: ${curDate.getMonth() + 1}/${curDate.getDate()}/${curDate.getFullYear()} ${hours}:${minutes}`,
            "",
            ...headers,
          ],
          ...rows,
        ];

        const worksheet = XLSX.utils.aoa_to_sheet(data);
        const range = XLSX.utils.decode_range(worksheet["!ref"]!);
        const dropletCount = exportDroplets.length;
        const voyageStartCol = 2 + dropletCount * 2;

        const applyColorToCell = (cellAddress: string) => {
          const cell = worksheet[cellAddress];
          if (!cell || typeof cell.v !== "number") return;
          const value = cell.v;
          if (value === 100) {
            cell.s = {
              fill: { fgColor: { rgb: "90EE90" } },
              font: { bold: true },
            };
          } else if (value >= 0 && value <= 33) {
            cell.s = {
              fill: { fgColor: { rgb: "FFCCCC" } },
              font: { bold: true },
            };
          } else if (value > 33 && value < 100) {
            cell.s = {
              fill: { fgColor: { rgb: "FFFFCC" } },
              font: { bold: true },
            };
          }
        };

        for (let R = 1; R <= range.e.r; ++R) {
          for (let C = 2; C < voyageStartCol; C += 2) {
            applyColorToCell(XLSX.utils.encode_cell({ r: R, c: C }));
          }
          for (let C = voyageStartCol; C <= range.e.c; C++) {
            applyColorToCell(XLSX.utils.encode_cell({ r: R, c: C }));
          }
        }

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Progress");
        const selectionSlug = (
          selectedVoyage?.name ??
          selectedPlaylist?.name ??
          ""
        )
          .replace(/[^\w-]+/g, "_")
          .replace(/^_+|_+$/g, "");
        const suffix = selectionSlug ? `_${selectionSlug}` : "";
        XLSX.writeFile(
          workbook,
          `${group.groupName.replace(/ /g, "_")}${suffix}_progress_report_${curDate.getMonth() + 1}_${curDate.getDate()}_${curDate.getFullYear()}.xlsx`,
        );
      }
    } catch (error) {
      console.error("Error exporting to Excel:", error);
      toast.error("Failed to export group progress");
    }
  };

  // Default to first voyage if no droplets exist
  const defaultValue = hasDroplets
    ? "all"
    : hasVoyages
      ? `voyage-${group.voyages![0].id}`
      : "all";

  // Set default on first render if needed
  if (selectedValue === "all" && !hasDroplets && hasVoyages) {
    setSelectedValue(defaultValue);
  }

  const now = timeZone ? DateTime.now().setZone(timeZone) : DateTime.now();
  const columns: ProgressColumn[] = isShowingVoyage
    ? voyagePlaylistNodes.map((node: VoyageNode) => ({
        id: node.id,
        label: node.playlist?.name || node.label,
        due: null,
        percent: (member) => getPlaylistCompletion(member.id, node),
      }))
    : displayedDroplets.map((droplet) => ({
        id: droplet.id,
        label: droplet.name,
        due: dropletDue(droplet),
        percent: (member) => getCompletionStatus(member.id, droplet.id),
      }));
  const overallOf = (member: AuthorizedUser) =>
    averageProgress(columns.map((column) => column.percent(member)));
  // The summary, Finished and Not started follow the item due next
  const focus = focusColumn(columns, now);
  const focusOf = (member: AuthorizedUser) =>
    focus ? focus.percent(member) : overallOf(member);
  const members = group.members ?? [];
  const buckets = progressBuckets(members.map(focusOf));
  const summaryTitle = focus?.due
    ? `${focus.label} · due ${formatDueDate(focus.due)} (${relativeDays(focus.due, now)})`
    : "Overall progress";
  const viewMembers = sortMembers(
    filterMembers(members, filter, focusOf, overallOf).filter((member) =>
      matchesSearch(member, query),
    ),
    sort,
    overallOf,
  );

  return (
    <div className="space-y-4">
      {columns.length > 0 && (
        <ProgressSummary title={summaryTitle} buckets={buckets} />
      )}

      {/* Figma "Toolbar" */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-80">
          <Search
            aria-hidden
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search members"
            aria-label="Search members"
            className="bg-surface border-input text-ui text-fg placeholder:text-subtle dark:bg-surface dark:border-input dark:text-fg dark:placeholder:text-subtle rounded-lg pl-9"
          />
        </div>
        <ToggleGroup
          type="single"
          value={filter}
          onValueChange={(value) => value && setFilter(value as ProgressFilter)}
          aria-label="Show members"
          className="bg-subtle flex gap-0.5 space-x-0 rounded-lg border-0 p-0.5 dark:border-0"
        >
          {FILTERS.map(({ value, label }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="text-meta text-muted hover:text-fg data-[state=on]:bg-canvas data-[state=on]:text-fg dark:text-muted dark:hover:text-fg dark:data-[state=on]:bg-canvas focus-visible:outline-focus rounded-md px-3 py-1 hover:bg-transparent focus-visible:outline focus-visible:outline-2 data-[state=on]:font-medium data-[state=on]:shadow-xs dark:hover:bg-transparent"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" after={<ChevronDown aria-hidden />}>
              Sort: {SORT_LABEL[sort]}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuRadioGroup
              value={sort}
              onValueChange={(value) => setSort(value as ProgressSort)}
            >
              <DropdownMenuRadioItem value="behind">
                Behind first
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="name">Name</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Select value={selectedValue} onValueChange={setSelectedValue}>
            <SelectTrigger className="w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {hasDroplets && (
                <SelectGroup>
                  <SelectLabel>Droplets</SelectLabel>
                  <SelectItem value="all">Droplets — All</SelectItem>
                  {group.playlists?.map((option) => (
                    <SelectItem key={option.name} value={option.name}>
                      Droplets — {option.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              {hasVoyages && (
                <SelectGroup>
                  <SelectLabel>Voyages</SelectLabel>
                  {group.voyages!.map((voyage) => (
                    <SelectItem key={voyage.id} value={`voyage-${voyage.id}`}>
                      Voyage — {voyage.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            before={<Download aria-hidden />}
            onClick={exportGridToExcel}
          >
            Export
          </Button>
        </div>
      </div>

      {columns.length > 0 && (
        <>
          <ProgressTable
            columns={columns}
            members={viewMembers}
            memberLabel={getMemberLabel}
            currentUserId={currentUserId}
            now={now}
          />
          <p aria-live="polite" className="text-meta text-subtle">
            Showing {viewMembers.length} of {members.length} members · sorted{" "}
            {sort === "behind" ? "behind first" : "by name"}
          </p>
        </>
      )}

      {/* Empty state */}
      {!isShowingVoyage && displayedDroplets.length === 0 && !hasVoyages && (
        <div className="rounded-xl border py-16 text-center">
          <p className="text-ui text-muted">
            No droplets have been added to this group yet.
          </p>
        </div>
      )}
    </div>
  );
}
