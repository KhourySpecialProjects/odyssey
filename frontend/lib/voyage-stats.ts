import { isCompletableNode } from "@/lib/voyage-progress";
import type { Voyage, VoyageNode } from "@/types";

/**
 * Voyage map numbers and wording, computed in one place (ODY-1009).
 *
 * The voyage page's map and Home's voyage strip (ODY-528) both import this, so
 * they always show the same counts, "You are here" island and Continue target.
 * Pure: no React, no fetching. Pass the voyage with its `voyage_nodes` and the
 * ids of the nodes the learner has completed (empty when not enrolled).
 *
 * A voyage is a list of islands (main-path nodes). Each island has branches
 * (nodes whose parent is that island). Progress is tracked per node, so an
 * island is "in-progress" once any node on it (the island or a branch) is
 * done, and "done" once every required, completable node on it is done.
 */

export type IslandStatus = "not-started" | "in-progress" | "done";

export interface VoyageCounts {
  islands: number;
  branches: number;
  /** Playlist nodes count their droplets; a droplet node counts 1 once a droplet is linked. */
  droplets: number;
  islandsDone: number;
}

export interface IslandStats {
  /** The island's voyage-node id (numeric `id`, as used by TreeNode). */
  nodeId: number;
  status: IslandStatus;
  isCurrent: boolean;
}

export interface ContinueTarget {
  /** The voyage node to open next. */
  nodeId: number;
  kind: "droplet" | "playlist";
  /** The droplet name, or the playlist name for a playlist node. */
  title: string;
  slug: string | null;
  href: string;
}

export interface VoyageStatsLabels {
  /** "5 islands · 11 branches · 23 droplets" */
  summary: string;
  /** "1 of 5 islands done" */
  islandsDone: string;
  /** "Continue: <title>", or null when there is nothing left to continue. */
  continueLabel: string | null;
}

export interface VoyageStats {
  counts: VoyageCounts;
  /** One entry per island, in map order. */
  islands: IslandStats[];
  /** The "You are here" island: first in progress, else first not started, else the last. Null for an empty voyage. */
  currentIslandId: number | null;
  /** What Continue opens: the first unfinished node on the current island. Null when nothing is left on it (optional branches count as left). */
  continueTarget: ContinueTarget | null;
  labels: VoyageStatsLabels;
}

/** The part of a Voyage this helper reads. */
export type VoyageStatsInput = Pick<Voyage, "slug"> & {
  voyage_nodes?: VoyageNode[];
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "5 islands · 11 branches · 23 droplets" */
export function formatVoyageSummary(
  counts: Pick<VoyageCounts, "islands" | "branches" | "droplets">,
): string {
  return [
    plural(counts.islands, "island"),
    `${counts.branches} ${counts.branches === 1 ? "branch" : "branches"}`,
    plural(counts.droplets, "droplet"),
  ].join(" · ");
}

/** "1 of 5 islands done" (singular: "1 of 1 island done") */
export function formatIslandsDone(
  counts: Pick<VoyageCounts, "islands" | "islandsDone">,
): string {
  return `${counts.islandsDone} of ${plural(counts.islands, "island")} done`;
}

const byOrder = (a: VoyageNode, b: VoyageNode) => a.orderIndex - b.orderIndex;

function nodeDropletCount(node: VoyageNode): number {
  if (node.nodeType === "droplet") return node.droplet ? 1 : 0;
  return node.playlist?.droplets?.length ?? 0;
}

function islandStatus(
  members: VoyageNode[],
  done: ReadonlySet<number>,
): IslandStatus {
  const completable = members.filter(isCompletableNode);
  const required = completable.filter((n) => n.branchType !== "optional");
  if (required.length > 0 && required.every((n) => done.has(n.id))) {
    return "done";
  }
  return members.some((n) => done.has(n.id)) ? "in-progress" : "not-started";
}

function toTarget(node: VoyageNode, voyageSlug: string): ContinueTarget | null {
  if (node.nodeType === "droplet") {
    const slug = node.droplet?.slug ?? null;
    return {
      nodeId: node.id,
      kind: "droplet",
      title: node.droplet?.name ?? node.label,
      slug,
      href: slug ? `/d/${slug}` : `/v/${voyageSlug}/unclaimed/${node.id}`,
    };
  }
  const slug = node.playlist?.slug ?? null;
  if (!slug) return null;
  return {
    nodeId: node.id,
    kind: "playlist",
    title: node.playlist?.name ?? node.label,
    slug,
    href: `/p/${slug}`,
  };
}

/**
 * Counts, per-island status, the "You are here" island and the Continue target
 * for a voyage, plus the label strings the map shows.
 *
 * @param voyage The voyage with its `voyage_nodes`.
 * @param completedNodeIds Ids of the voyage nodes the learner has completed.
 */
export function voyageStats(
  voyage: VoyageStatsInput,
  completedNodeIds: ReadonlySet<number>,
): VoyageStats {
  const nodes = voyage.voyage_nodes ?? [];
  const mains = nodes.filter((n) => n.isMainPath).sort(byOrder);
  const branchesOf = (main: VoyageNode) =>
    nodes
      .filter((n) => !n.isMainPath && n.parentNode?.id === main.id)
      .sort(byOrder);

  const groups = mains.map((main) => ({ main, branches: branchesOf(main) }));
  const statuses = groups.map(({ main, branches }) =>
    islandStatus([main, ...branches], completedNodeIds),
  );

  const current =
    statuses.indexOf("in-progress") >= 0
      ? statuses.indexOf("in-progress")
      : statuses.indexOf("not-started") >= 0
        ? statuses.indexOf("not-started")
        : groups.length - 1;
  const currentGroup = groups[current];

  // The island first, then required branches, then optional ones.
  const nextNode = currentGroup
    ? [
        currentGroup.main,
        ...currentGroup.branches.filter((b) => b.branchType !== "optional"),
        ...currentGroup.branches.filter((b) => b.branchType === "optional"),
      ].find((n) => isCompletableNode(n) && !completedNodeIds.has(n.id))
    : undefined;
  const continueTarget = nextNode ? toTarget(nextNode, voyage.slug) : null;

  const counts: VoyageCounts = {
    islands: groups.length,
    branches: nodes.length - mains.length,
    droplets: nodes.reduce((sum, n) => sum + nodeDropletCount(n), 0),
    islandsDone: statuses.filter((s) => s === "done").length,
  };

  return {
    counts,
    islands: groups.map(({ main }, i) => ({
      nodeId: main.id,
      status: statuses[i],
      isCurrent: i === current,
    })),
    currentIslandId: currentGroup?.main.id ?? null,
    continueTarget,
    labels: {
      summary: formatVoyageSummary(counts),
      islandsDone: formatIslandsDone(counts),
      continueLabel: continueTarget
        ? `Continue: ${continueTarget.title}`
        : null,
    },
  };
}
