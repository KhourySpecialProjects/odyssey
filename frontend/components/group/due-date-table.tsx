"use client";

import { DateTime } from "luxon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  dueDateKey,
  isDueDateChanged,
  type DueDateItemKind,
} from "@/lib/group-due-dates";
import {
  assignDropletDueDate,
  assignPlaylistDueDate,
} from "@/lib/requests/groups";
import { cn } from "@/lib/utils";
import type { Droplet, Group, Playlist } from "@/types";
import DateTimePicker from "./datetime-picker";

type Row =
  | { kind: "droplet"; item: Droplet }
  | { kind: "playlist"; item: Playlist };

const HREF: Record<DueDateItemKind, string> = { droplet: "/d", playlist: "/p" };
const KIND_LABEL: Record<DueDateItemKind, string> = {
  droplet: "Droplet",
  playlist: "Playlist",
};
// Same look as the progress table (Figma "Member table")
const headCls =
  "bg-surface text-label text-fg sticky top-0 z-10 border-b px-4 py-2.5 text-left font-semibold";
const cellCls = "bg-canvas h-10 border-b px-4 py-2 group-last:border-b-0";

/**
 * The group's due dates, edited in bulk (ODY-1002): changed rows get a left
 * border and a dot, and one Save writes them all. Rows that fail to save stay
 * changed so they can be saved again.
 */
export function DueDateTable({
  group,
  initialDueDates,
}: {
  group: Group;
  /** Saved ISO due date per row key (see dueDateKey); null for none */
  initialDueDates: Record<string, string | null>;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialDueDates);
  const [edits, setEdits] = useState<Record<string, DateTime | null>>({});
  const [saving, setSaving] = useState(false);

  const rows: Row[] = [
    ...[...(group.droplets ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((item) => ({ kind: "droplet" as const, item })),
    ...(group.playlists ?? []).map((item) => ({
      kind: "playlist" as const,
      item,
    })),
  ];
  const keyOf = (row: Row) => dueDateKey(row.kind, row.item.id);
  const savedValue = (key: string) => saved[key] ?? null;
  const valueOf = (key: string) =>
    key in edits
      ? edits[key]
      : savedValue(key)
        ? DateTime.fromISO(savedValue(key)!)
        : null;
  const changed = rows.filter((row) => {
    const key = keyOf(row);
    return key in edits && isDueDateChanged(savedValue(key), edits[key]);
  });

  useEffect(() => {
    if (changed.length === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  const edit = (key: string, date: DateTime | null) =>
    setEdits((current) => ({ ...current, [key]: date }));

  const save = async () => {
    setSaving(true);
    const written: Record<string, string | null> = {};
    const failed: string[] = [];
    // One item at a time: each call already writes every member's row in parallel
    for (const row of changed) {
      const key = keyOf(row);
      const iso = edits[key]?.toISO() ?? null;
      const result =
        row.kind === "droplet"
          ? await assignDropletDueDate(iso, group, row.item)
          : await assignPlaylistDueDate(iso, group, row.item);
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
    if (count > 0) router.refresh();
    if (failed.length > 0) {
      toast.error(`Couldn't save ${failed.join(", ")}. Try again.`);
    } else {
      toast.success(`Saved ${count} due ${count === 1 ? "date" : "dates"}`);
    }
  };

  if (rows.length === 0) {
    return (
      <p className="text-ui text-muted rounded-xl border py-12 text-center">
        Add droplets or playlists to this group to give them due dates.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-canvas max-h-[calc(100dvh-6rem)] overflow-auto rounded-xl border">
        <table className="w-full border-separate border-spacing-0">
          <caption className="sr-only">Due dates</caption>
          <thead>
            <tr>
              <th className={headCls}>Item</th>
              <th className={headCls}>Type</th>
              <th className={headCls}>Due date</th>
              <th className={headCls}>
                <span className="sr-only">Clear</span>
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
                      {isChanged && <span className="sr-only">, unsaved</span>}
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
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!value || saving}
                      onClick={() => edit(key, null)}
                      aria-label={`Clear the due date for ${name}`}
                    >
                      Clear
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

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
              onClick={() => setEdits({})}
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
