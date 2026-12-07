"use client";

import { DateTime } from "luxon";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Tabs } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  assignable,
  type AssignPick,
  type FocusFilter,
} from "@/lib/group-assign";
import { dueDateKey, type DueDateItemKind } from "@/lib/group-due-dates";
import { getAddableDroplets } from "@/lib/requests/droplet";
import { getPickablePlaylists } from "@/lib/requests/playlist";
import { uppercaseFirstChar } from "@/lib/utils";
import type { Droplet, Playlist } from "@/types";
import DateTimePicker from "./datetime-picker";

const FOCUS_FILTERS: { value: FocusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "technical", label: "Technical" },
  { value: "professional", label: "Professional" },
  { value: "personal", label: "Personal" },
];

// Same segmented control as the progress toolbar (Figma "Segment")
const segmentCls =
  "text-meta text-muted hover:text-fg data-[state=on]:bg-canvas data-[state=on]:text-fg dark:text-muted dark:hover:text-fg dark:data-[state=on]:bg-canvas focus-visible:outline-focus rounded-md px-3 py-1 hover:bg-transparent focus-visible:outline focus-visible:outline-2 data-[state=on]:font-medium data-[state=on]:shadow-xs dark:hover:bg-transparent";

type Item = Droplet | Playlist;

/**
 * "+ Assign" (ODY-1010): one dialog for droplets and playlists, with search,
 * a focus-area filter and, when `withDates`, a due date for each pick.
 * Items in `exclude` (dueDateKey keys) are already assigned and don't show.
 */
export function AssignDialog({
  open,
  onOpenChange,
  exclude,
  onAssign,
  withDates = true,
  defaultTab = "droplet",
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exclude: string[];
  onAssign: (picks: AssignPick[]) => void;
  withDates?: boolean;
  defaultTab?: DueDateItemKind;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}) {
  const [droplets, setDroplets] = useState<Droplet[] | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<FocusFilter>("all");
  const [tab, setTab] = useState<DueDateItemKind>(defaultTab);
  const [picks, setPicks] = useState<Record<string, AssignPick>>({});

  useEffect(() => {
    if (!open) return;
    setTab(defaultTab);
    let live = true;
    Promise.all([getAddableDroplets(), getPickablePlaylists()])
      .then(([allDroplets, allPlaylists]) => {
        if (!live) return;
        setDroplets(allDroplets.filter((d) => d.status !== "draft"));
        setPlaylists(allPlaylists);
      })
      .catch(() => {
        if (!live) return;
        setDroplets([]);
        setPlaylists([]);
      });
    return () => {
      live = false;
    };
  }, [open, defaultTab]);

  const close = () => {
    setPicks({});
    setQuery("");
    setFocus("all");
    onOpenChange(false);
  };

  const filters = { query, focus, exclude: new Set(exclude) };
  const shown = {
    droplet: droplets && assignable("droplet", droplets, filters),
    playlist: playlists && assignable("playlist", playlists, filters),
  };
  const picked = Object.values(picks);

  const toggle = (kind: DueDateItemKind, item: Item) => {
    const key = dueDateKey(kind, item.id);
    setPicks(({ [key]: was, ...rest }) =>
      was ? rest : { ...rest, [key]: { kind, item, due: null } as AssignPick },
    );
  };
  const setDue = (key: string, due: DateTime | null) =>
    setPicks((current) => ({ ...current, [key]: { ...current[key], due } }));

  const list = (kind: DueDateItemKind) => {
    const items = shown[kind];
    if (!items) {
      return (
        <p aria-busy="true" className="text-ui text-muted py-8 text-center">
          Loading…
        </p>
      );
    }
    if (items.length === 0) {
      return (
        <p className="text-ui text-muted py-8 text-center">
          Nothing matches. Try another search or focus area.
        </p>
      );
    }
    return (
      <ul className="max-h-[45vh] overflow-y-auto rounded-xl border">
        {items.map((item) => {
          const key = dueDateKey(kind, item.id);
          const pick = picks[key];
          const id = `assign-${key}`;
          const focusArea = kind === "droplet" && (item as Droplet).focusArea;
          return (
            <li
              key={key}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5 last:border-b-0"
            >
              <Checkbox
                id={id}
                checked={!!pick}
                onCheckedChange={() => toggle(kind, item)}
              />
              <label
                htmlFor={id}
                className="text-ui text-fg min-w-0 flex-1 cursor-pointer"
              >
                <span className="line-clamp-1">{item.name}</span>
              </label>
              {focusArea && (
                <Badge variant="focus" area={focusArea}>
                  {uppercaseFirstChar(focusArea)}
                </Badge>
              )}
              {kind === "playlist" && (
                <span className="text-meta text-muted">
                  {(item as Playlist).droplets?.length ?? 0} droplets
                </span>
              )}
              {pick && withDates && (
                <div className="basis-full pl-7">
                  <DateTimePicker
                    date={pick.due}
                    onChange={(due) => setDue(key, due)}
                    aria-label={`Due date for ${item.name}`}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      size="lg"
      title="Assign to this group"
      description={
        withDates
          ? "Pick droplets and playlists, and give each a due date if you like."
          : "Pick droplets and playlists to add to this group."
      }
      returnFocusRef={returnFocusRef}
      footer={
        <div className="flex w-full items-center gap-2">
          <span aria-live="polite" className="text-meta text-muted mr-auto">
            {picked.length} selected
          </span>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={picked.length === 0}
            onClick={() => {
              onAssign(picked);
              close();
            }}
          >
            {picked.length > 0 ? `Assign ${picked.length}` : "Assign"}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Search
            aria-hidden
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search droplets and playlists"
            aria-label="Search droplets and playlists"
            className="bg-surface border-input text-ui text-fg placeholder:text-subtle dark:bg-surface dark:border-input dark:text-fg dark:placeholder:text-subtle rounded-lg pl-9"
          />
        </div>
        <ToggleGroup
          type="single"
          value={focus}
          onValueChange={(value) => value && setFocus(value as FocusFilter)}
          aria-label="Focus area"
          className="bg-subtle flex w-fit gap-0.5 space-x-0 rounded-lg border-0 p-0.5 dark:border-0"
        >
          {FOCUS_FILTERS.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value} className={segmentCls}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Tabs
          aria-label="Content type"
          value={tab}
          onValueChange={(value) => setTab(value as DueDateItemKind)}
          items={[
            {
              value: "droplet",
              label: "Droplets",
              count: shown.droplet?.length,
              content: list("droplet"),
            },
            {
              value: "playlist",
              label: "Playlists",
              count: shown.playlist?.length,
              content: list("playlist"),
            },
          ]}
        />
      </div>
    </ResponsiveDialog>
  );
}
