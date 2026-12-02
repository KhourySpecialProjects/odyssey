"use client";

import { Droplet, Voyage, VoyageNode } from "@/types";
import { Playlist } from "@/types";
import { AuthorizedUser } from "@/types";
import React, { useMemo, useState } from "react";
import { ArrowDownWideNarrow, FileSpreadsheet } from "lucide-react";
import { Button } from "../ui/button";
import { toast } from "sonner";
import {
  averageProgress,
  progressBuckets,
  sortMembers,
  type ProgressBuckets,
  type ProgressSort,
} from "@/lib/group-progress";
import { cn } from "@/lib/utils";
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
}

/** One progress column: a droplet, or a voyage's playlist node. */
type ProgressColumn = {
  id: number;
  label: string;
  percent: (member: AuthorizedUser) => number;
};

const barColor = (pct: number) =>
  pct >= 100 ? "bg-success" : pct > 33 ? "bg-warning" : "bg-danger";

/** The group's member × item progress as one stacked bar (ODY-1002). */
function ProgressSummary({ buckets }: { buckets: ProgressBuckets }) {
  const total = buckets.done + buckets.inProgress + buckets.notStarted;
  const segments = [
    { label: "done", count: buckets.done, cls: "bg-success" },
    { label: "in progress", count: buckets.inProgress, cls: "bg-warning" },
    { label: "not started", count: buckets.notStarted, cls: "bg-muted" },
  ];
  const summary = segments.map((s) => `${s.count} ${s.label}`).join(", ");
  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Group progress: ${summary}`}
        className="bg-muted flex h-3 w-full overflow-hidden rounded-full"
      >
        {total > 0 &&
          segments.map(
            (s) =>
              s.count > 0 && (
                <div
                  key={s.label}
                  className={cn("h-full", s.cls)}
                  style={{ width: `${(s.count / total) * 100}%` }}
                />
              ),
          )}
      </div>
      <ul aria-hidden="true" className="text-meta text-muted flex gap-4">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", s.cls)} />
            {s.count} {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Members × items. Grows with the window and scrolls inside itself, so the
 * header row and the member column stay in view; 40px rows.
 */
function ProgressTable({
  columns,
  members,
  memberLabel,
}: {
  columns: ProgressColumn[];
  members: AuthorizedUser[];
  memberLabel: (member: AuthorizedUser) => string;
}) {
  return (
    <div className="max-h-[70vh] overflow-auto rounded-lg border">
      <table className="w-full border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="bg-subtle text-meta text-muted sticky top-0 left-0 z-20 h-10 min-w-48 border-b px-4 text-left font-medium">
              Member
            </th>
            {columns.map((column) => (
              <th
                key={column.id}
                className="bg-subtle text-meta text-muted sticky top-0 z-10 h-10 min-w-36 border-b px-4 text-left font-medium"
              >
                <span className="line-clamp-1" title={column.label}>
                  {column.label}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.id} className="group">
              <th
                scope="row"
                title={member.email}
                className="bg-surface text-ui text-fg sticky left-0 z-10 h-10 border-b px-4 text-left font-medium group-last:border-b-0"
              >
                <span className="line-clamp-1">{memberLabel(member)}</span>
              </th>
              {columns.map((column) => {
                const pct = column.percent(member);
                return (
                  <td
                    key={column.id}
                    className="bg-surface h-10 border-b px-4 group-last:border-b-0"
                  >
                    <div className="flex items-center gap-2">
                      <div className="bg-muted h-1.5 w-16 overflow-hidden rounded-full">
                        <div
                          className={cn("h-full rounded-full", barColor(pct))}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={cn(
                          "text-meta tabular-nums",
                          pct >= 100
                            ? "text-success font-medium"
                            : "text-muted",
                        )}
                      >
                        {Math.round(pct)}%
                      </span>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GroupProgressGrid({ group, statuses }: GroupProgressGridProps) {
  const [selectedValue, setSelectedValue] = useState<string>("all");
  const [sort, setSort] = useState<ProgressSort>("name");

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

  const columns: ProgressColumn[] = isShowingVoyage
    ? voyagePlaylistNodes.map((node: VoyageNode) => ({
        id: node.id,
        label: node.playlist?.name || node.label,
        percent: (member) => getPlaylistCompletion(member.id, node),
      }))
    : displayedDroplets.map((droplet) => ({
        id: droplet.id,
        label: droplet.name,
        percent: (member) => getCompletionStatus(member.id, droplet.id),
      }));
  const percentsOf = (member: AuthorizedUser) =>
    columns.map((column) => column.percent(member));
  const viewMembers = sortMembers(group.members ?? [], sort, (member) =>
    averageProgress(percentsOf(member)),
  );
  const buckets = progressBuckets(viewMembers.flatMap(percentsOf));

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={selectedValue} onValueChange={setSelectedValue}>
          <SelectTrigger className="w-[260px]">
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
          size="sm"
          before={<ArrowDownWideNarrow aria-hidden />}
          aria-pressed={sort === "behind"}
          onClick={() => setSort(sort === "behind" ? "name" : "behind")}
        >
          Behind first
        </Button>
        <Button
          variant="outline"
          size="sm"
          before={<FileSpreadsheet aria-hidden />}
          onClick={exportGridToExcel}
        >
          Export
        </Button>
      </div>

      {columns.length > 0 && (
        <>
          <ProgressSummary buckets={buckets} />
          <ProgressTable
            columns={columns}
            members={viewMembers}
            memberLabel={getMemberLabel}
          />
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
