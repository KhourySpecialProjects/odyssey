"use client";

import { DateTime } from "luxon";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AssignPick } from "@/lib/group-assign";
import {
  dueDateKey,
  isDueDateChanged,
  type DueDateItemKind,
} from "@/lib/group-due-dates";
import {
  assignDropletDueDate,
  assignPlaylistDueDate,
  enrollUsers,
  updateGroup,
} from "@/lib/requests/groups";
import { cn } from "@/lib/utils";
import type { Droplet, Group, Playlist } from "@/types";
import { AssignDialog } from "./assign-dialog";
import DateTimePicker from "./datetime-picker";

type Row = (
  | { kind: "droplet"; item: Droplet }
  | { kind: "playlist"; item: Playlist }
) & {
  /** Picked in "+ Assign" and not in the group until Save */
  isNew?: boolean;
};

const HREF: Record<DueDateItemKind, string> = { droplet: "/d", playlist: "/p" };
const KIND_LABEL: Record<DueDateItemKind, string> = {
  droplet: "Droplet",
  playlist: "Playlist",
};
// Same look as the progress table (Figma "Member table")
const headCls =
  "bg-surface text-label text-fg sticky top-0 z-10 border-b px-4 py-2.5 text-left font-semibold";
const cellCls = "bg-canvas h-10 border-b px-4 py-2 group-last:border-b-0";

const keyOf = (row: { kind: DueDateItemKind; item: { id: number } }) =>
  dueDateKey(row.kind, row.item.id);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The group's due dates, edited in bulk (ODY-1002): changed rows get a left
 * border and a dot, and one Save writes them all. Rows that fail to save stay
 * changed so they can be saved again. "+ Assign" (ODY-1010) adds unsaved
 * rows; Save adds those items to the group first, then writes their dates.
 */
export function DueDateTable({
  group,
  initialDueDates,
  openAssign = false,
}: {
  group: Group;
  /** Saved ISO due date per row key (see dueDateKey); null for none */
  initialDueDates: Record<string, string | null>;
  /** Open "+ Assign" on arrival (the group header's button) */
  openAssign?: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialDueDates);
  const [edits, setEdits] = useState<Record<string, DateTime | null>>({});
  // Picked in "+ Assign" and not saved to the group yet
  const [pending, setPending] = useState<AssignPick[]>([]);
  // Saved to the group, until the refreshed group lists them
  const [added, setAdded] = useState<AssignPick[]>([]);
  const [assignOpen, setAssignOpen] = useState(openAssign);
  const [saving, setSaving] = useState(false);
  const assignButtonRef = useRef<HTMLButtonElement>(null);

  const groupRows: Row[] = [
    ...[...(group.droplets ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((item) => ({ kind: "droplet" as const, item })),
    ...(group.playlists ?? []).map((item) => ({
      kind: "playlist" as const,
      item,
    })),
  ];
  const inGroup = new Set(groupRows.map(keyOf));
  const extraRows = (picks: AssignPick[], isNew: boolean): Row[] =>
    picks
      .filter((pick) => !inGroup.has(keyOf(pick)))
      .map((pick) => ({ ...pick, isNew }) as Row);
  const rows: Row[] = [
    ...groupRows,
    ...extraRows(added, false),
    ...extraRows(pending, true),
  ];
  const savedValue = (key: string) => saved[key] ?? null;
  const valueOf = (key: string) =>
    key in edits
      ? edits[key]
      : savedValue(key)
        ? DateTime.fromISO(savedValue(key)!)
        : null;
  const changed = rows.filter((row) => {
    const key = keyOf(row);
    return (
      row.isNew ||
      (key in edits && isDueDateChanged(savedValue(key), edits[key]))
    );
  });

  useEffect(() => {
    if (changed.length === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  const edit = (key: string, date: DateTime | null) =>
    setEdits((current) => ({ ...current, [key]: date }));
  const dropEdit = (key: string) =>
    setEdits(({ [key]: _dropped, ...rest }) => rest);

  const assign = (picks: AssignPick[]) => {
    setPending((current) => [...current, ...picks]);
    setEdits((current) => ({
      ...current,
      ...Object.fromEntries(
        picks.filter((p) => p.due).map((p) => [keyOf(p), p.due]),
      ),
    }));
  };
  const unassign = (key: string) => {
    setPending((current) => current.filter((pick) => keyOf(pick) !== key));
    dropEdit(key);
  };
  const discard = () => {
    setEdits({});
    setPending([]);
  };

  /** Adds the picked items to the group, keeping its order, and enrolls members. */
  const addPendingToGroup = async () => {
    const withAdded = (kind: DueDateItemKind, current: { id: number }[]) => [
      ...current.map(({ id }) => ({ id })),
      ...[...added, ...pending]
        .filter((pick) => pick.kind === kind && !inGroup.has(keyOf(pick)))
        .map((pick) => ({ id: pick.item.id })),
    ];
    const updated = await updateGroup(group.id, {
      droplets: withAdded("droplet", group.droplets ?? []),
      playlists: withAdded("playlist", group.playlists ?? []),
    });
    if (!updated.ok) throw new Error(updated.error);
    const enrolled = await enrollUsers(group.id);
    if (!enrolled.ok) throw new Error(enrolled.error);
  };

  const save = async () => {
    setSaving(true);
    const newItems = pending;
    if (newItems.length > 0) {
      try {
        await addPendingToGroup();
      } catch {
        setSaving(false);
        toast.error(
          `Couldn't assign ${newItems.map((p) => p.item.name).join(", ")}. Try again.`,
        );
        return;
      }
      setPending([]);
      setAdded((current) => [...current, ...newItems]);
    }

    const written: Record<string, string | null> = {};
    const failed: string[] = [];
    // One item at a time: each call already writes every member's row in parallel
    for (const row of changed) {
      const key = keyOf(row);
      if (!(key in edits)) continue; // newly assigned with no date
      const iso = edits[key]?.toISO() ?? null;
      const result =
        row.kind === "droplet"
          ? await assignDropletDueDate(iso, group.id, row.item.id)
          : await assignPlaylistDueDate(iso, group.id, row.item.id);
      if (result?.success) written[key] = iso;
      else failed.push(row.item.name);
    }
    setSaved((current) => ({ ...current, ...written }));
    setEdits((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !(key in written)),
      ),
    );
    setSaving(false);

    const count = Object.keys(written).length;
    if (newItems.length > 0 || count > 0) router.refresh();
    if (failed.length > 0) {
      toast.error(`Couldn't save ${failed.join(", ")}. Try again.`);
      return;
    }
    const dates = plural(count, "due date");
    toast.success(
      newItems.length === 0
        ? `Saved ${dates}`
        : count === 0
          ? `Assigned ${plural(newItems.length, "item")}`
          : `Assigned ${plural(newItems.length, "item")} and saved ${dates}`,
    );
  };

  return (
    <div className="space-y-4">
      {/* Figma "+ Assign" */}
      <div className="flex justify-end">
        <Button
          ref={assignButtonRef}
          before={<Plus aria-hidden />}
          disabled={saving}
          onClick={() => setAssignOpen(true)}
        >
          Assign
        </Button>
      </div>
      <AssignDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        exclude={rows.map(keyOf)}
        onAssign={assign}
        returnFocusRef={assignButtonRef}
      />

      {rows.length === 0 ? (
        <p className="text-ui text-muted rounded-xl border py-12 text-center">
          Nothing is assigned yet. Use Assign to add droplets or playlists with
          due dates.
        </p>
      ) : (
        <div className="bg-canvas max-h-[calc(100dvh-6rem)] overflow-auto rounded-xl border">
          <table className="w-full border-separate border-spacing-0">
            <caption className="sr-only">Due dates</caption>
            <thead>
              <tr>
                <th className={headCls}>Item</th>
                <th className={headCls}>Type</th>
                <th className={headCls}>Due date</th>
                <th className={headCls}>
                  <span className="sr-only">Clear or remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = keyOf(row);
                const value = valueOf(key);
                const isChanged = changed.includes(row);
                const name = row.item.name;
                return (
                  <tr
                    key={key}
                    className="group"
                    data-changed={isChanged || undefined}
                    data-new={row.isNew || undefined}
                  >
                    <td
                      className={cn(
                        cellCls,
                        "border-l-4",
                        isChanged ? "border-l-accent" : "border-l-transparent",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        {isChanged && (
                          <span
                            aria-hidden="true"
                            className="bg-accent h-2 w-2 shrink-0 rounded-full"
                          />
                        )}
                        <Link
                          href={`${HREF[row.kind]}/${row.item.slug}`}
                          className="text-ui text-fg line-clamp-1 hover:underline"
                        >
                          {name}
                        </Link>
                        {row.isNew && (
                          <span className="bg-accent-soft text-accent-text text-label shrink-0 rounded-full px-2 font-semibold">
                            New
                          </span>
                        )}
                        {isChanged && (
                          <span className="sr-only">, unsaved</span>
                        )}
                      </div>
                    </td>
                    <td className={cn(cellCls, "text-meta text-muted")}>
                      {KIND_LABEL[row.kind]}
                    </td>
                    <td className={cellCls}>
                      <DateTimePicker
                        date={value}
                        onChange={(date) => edit(key, date)}
                        aria-label={`Due date for ${name}`}
                      />
                    </td>
                    <td className={cn(cellCls, "text-right")}>
                      {row.isNew ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={saving}
                          onClick={() => unassign(key)}
                          aria-label={`Don't assign ${name}`}
                        >
                          Remove
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!value || saving}
                          onClick={() => edit(key, null)}
                          aria-label={`Clear the due date for ${name}`}
                        >
                          Clear
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div
        aria-live="polite"
        className={cn(
          "bg-canvas sticky bottom-4 flex items-center justify-between gap-3 rounded-xl border p-3 shadow-md",
          changed.length === 0 && "sr-only",
        )}
      >
        <p className="text-ui text-fg">
          {changed.length === 0
            ? "All due dates saved"
            : `${changed.length} unsaved ${changed.length === 1 ? "change" : "changes"}`}
        </p>
        {changed.length > 0 && (
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={discard}
            >
              Discard
            </Button>
            <Button size="sm" loading={saving} onClick={save}>
              Save
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
