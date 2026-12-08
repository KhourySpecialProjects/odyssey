"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  IconDroplet,
  IconLayoutList,
  IconMap,
  IconMessage,
} from "@tabler/icons-react";
import type { Droplet, Playlist, Voyage } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  STATUS_LABEL,
  STATUS_TONE,
  type DraftStatus,
} from "@/lib/draft-status";
import { relativeTime } from "@/lib/mentor/chat-row";
import {
  applySort,
  dropletCreatorStatus,
  dropletMatchesFilters,
  matchesSearch,
  matchesStatusSegment,
  playlistCreatorStatus,
  playlistMatchesFilters,
  voyageCreatorStatus,
  voyageMatchesFilters,
} from "@/components/my-content/apply-sort-filter";
import {
  dropletDraftHrefs,
  voyageDraftHref,
} from "@/components/my-content/creator-links";
import {
  CREATOR_DEFAULT_SORT,
  TAB_ALLOWED_PARAMS,
  parseStatusParam,
} from "@/components/my-content/sort-filter-options";

type Tab = "droplets" | "playlists" | "voyages";

type Row = {
  id: number;
  title: string;
  href: string;
  status: DraftStatus;
  note?: string | null;
  contents: string;
  updatedAt?: string;
};

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const csv = (v: string | null) => v?.split(",").filter(Boolean) ?? [];

const EMPTY: Record<
  Tab,
  { title: string; message: string; icon: typeof IconDroplet }
> = {
  droplets: {
    title: "No droplets yet",
    message: "Create a new droplet to get started.",
    icon: IconDroplet,
  },
  playlists: {
    title: "No playlists yet",
    message: "Create a new playlist to get started.",
    icon: IconLayoutList,
  },
  voyages: {
    title: "No voyages yet",
    message: "Create a new voyage to get started.",
    icon: IconMap,
  },
};

interface CreatorTableProps {
  tab: Tab;
  droplets?: Droplet[];
  playlists?: Playlist[];
  voyages?: Voyage[];
}

/** One table for every Create tab: Title | Status | Contents | Updated. */
export function CreatorTable({
  tab,
  droplets = [],
  playlists = [],
  voyages = [],
}: CreatorTableProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const q = searchParams.get("q") ?? "";
  const sortKey = searchParams.get("sort") ?? CREATOR_DEFAULT_SORT.slug;
  const segment = parseStatusParam(searchParams.get("status"));

  const { all, rows } = useMemo(() => {
    const visibility = csv(searchParams.get("visibility"));
    let built: (Row & { include: boolean })[] = [];
    if (tab === "droplets") {
      const hrefs = dropletDraftHrefs(droplets);
      const filters = {
        visibility,
        focusArea: csv(searchParams.get("focusArea")),
        type: csv(searchParams.get("type")),
        difficulty: csv(searchParams.get("difficulty")),
      };
      built = applySort(droplets, sortKey)
        .filter((d) => matchesSearch(d, q))
        .filter((d) => dropletMatchesFilters(d, filters))
        .map((d) => {
          const status = dropletCreatorStatus(d);
          return {
            id: d.id,
            title: d.name,
            href: hrefs.get(d.id) ?? `/draft/d/${d.slug}`,
            status,
            note: status === "changes" ? d.reviewNote : null,
            contents: plural(d.lessons?.length ?? 0, "lesson", "lessons"),
            updatedAt: d.updatedAt,
            include: matchesStatusSegment(status, segment),
          };
        });
    } else if (tab === "playlists") {
      const filters = { visibility, public: csv(searchParams.get("public")) };
      built = applySort(playlists, sortKey)
        .filter((p) => matchesSearch(p, q))
        .filter((p) => playlistMatchesFilters(p, filters))
        .map((p) => {
          const status = playlistCreatorStatus(p);
          return {
            id: p.id,
            title: p.name,
            href: `/draft/p/${p.slug}`,
            status,
            contents: plural(p.droplets?.length ?? 0, "droplet", "droplets"),
            updatedAt: p.updatedAt,
            include: matchesStatusSegment(status, segment),
          };
        });
    } else {
      built = applySort(voyages, sortKey)
        .filter((v) => matchesSearch(v, q))
        .filter((v) => voyageMatchesFilters(v, { visibility }))
        .map((v) => {
          const status = voyageCreatorStatus(v);
          return {
            id: v.id,
            title: v.name,
            href: voyageDraftHref(v),
            status,
            contents: plural(v.voyage_nodes?.length ?? 0, "island", "islands"),
            updatedAt: v.updatedAt,
            include: matchesStatusSegment(status, segment),
          };
        });
    }
    return { all: built, rows: built.filter((r) => r.include) };
  }, [tab, droplets, playlists, voyages, sortKey, q, segment, searchParams]);

  const total =
    tab === "droplets"
      ? droplets.length
      : tab === "playlists"
        ? playlists.length
        : voyages.length;

  const showAll = () => {
    const params = new URLSearchParams(searchParams);
    params.delete("status");
    router.push(`${pathname}?${params.toString()}`);
  };

  // CreateActions opens its Type dialog when it sees ?new=droplet
  const newDroplet = () => {
    const params = new URLSearchParams(searchParams);
    params.set("new", "droplet");
    router.push(`${pathname}?${params.toString()}`);
  };

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams);
    TAB_ALLOWED_PARAMS[tab]
      .filter((key) => key !== "tab")
      .forEach((key) => params.delete(key));
    router.push(`${pathname}?${params.toString()}`);
  };

  const empty = EMPTY[tab];
  const EmptyIcon = empty.icon;
  const emptyIcon = <EmptyIcon className="text-muted h-7 w-7" stroke={1.5} />;

  if (total === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={empty.title}
        message={empty.message}
        action={
          tab === "droplets" ? (
            <Button size="sm" onClick={newDroplet}>
              New droplet
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link
                href={`/new/${tab === "playlists" ? "playlist" : "voyage"}`}
              >
                {tab === "playlists" ? "New playlist" : "New voyage"}
              </Link>
            </Button>
          )
        }
      />
    );
  }

  if (rows.length === 0) {
    // The status control alone hides everything: offer to reset just that
    const statusOnly = segment !== "all" && all.length > 0;
    return (
      <EmptyState
        icon={emptyIcon}
        title={statusOnly ? "Nothing with this status" : `No matching ${tab}`}
        message={
          statusOnly
            ? undefined
            : `No ${tab} match your current search or filters.`
        }
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={statusOnly ? showAll : clearFilters}
          >
            {statusOnly ? "Show all" : "Clear filters"}
          </Button>
        }
      />
    );
  }

  return (
    <div className="bg-raised overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="bg-surface text-muted sticky top-0 z-10 h-10 text-xs font-medium">
            <th scope="col" className="px-4">
              Title
            </th>
            <th scope="col" className="px-4">
              Status
            </th>
            <th scope="col" className="hidden px-4 sm:table-cell">
              Contents
            </th>
            <th scope="col" className="hidden px-4 sm:table-cell">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t align-top">
              <td className="px-4 py-3">
                <Link
                  href={row.href}
                  className="text-ink font-semibold hover:underline"
                >
                  {row.title}
                </Link>
                {row.note && (
                  <p className="text-warning mt-1 flex items-start gap-1 text-xs">
                    <IconMessage
                      aria-hidden="true"
                      className="mt-px h-3.5 w-3.5 shrink-0"
                    />
                    <span>{row.note}</span>
                  </p>
                )}
              </td>
              <td className="px-4 py-3">
                <Badge variant="status" tone={STATUS_TONE[row.status]}>
                  {STATUS_LABEL[row.status]}
                </Badge>
              </td>
              <td className="text-muted hidden px-4 py-3 sm:table-cell">
                {row.contents}
              </td>
              <td
                className="text-muted hidden px-4 py-3 sm:table-cell"
                suppressHydrationWarning
              >
                {relativeTime(row.updatedAt ?? null)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
