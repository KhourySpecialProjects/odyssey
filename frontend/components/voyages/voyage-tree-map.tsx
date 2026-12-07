import Link from "next/link";
import { Check, Compass, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { VoyageStats } from "@/lib/voyage-stats";
import { VoyageTreeIsland } from "./voyage-tree-island";

export interface TreeNode {
  id: number | string;
  label: string;
  slug?: string;
  href?: string;
  dropletCount?: number;
  isMainPath: boolean;
  branchType: "required" | "optional";
  parentId?: number | string | null;
  orderIndex: number;
  status?: "completed" | "available" | "locked";
  nodeType: "playlist" | "droplet";
  claimStatus?: "unclaimed" | "claimed" | "authored" | null;
}

interface VoyageTreeMapProps {
  nodes: TreeNode[];
  /** From voyageStats(). Adds the summary line, "In progress" and "You are here". */
  stats?: VoyageStats;
  /** Show "You are here" and Continue (only for an enrolled learner). */
  showHere?: boolean;
}

/** Beyond this many islands the map scrolls sideways with a fade at the edges. */
const SCROLL_AFTER_ISLANDS = 6;
const EDGE_FADE =
  "sm:[mask-image:linear-gradient(to_right,transparent,black_32px,black_calc(100%-32px),transparent)]";

function subtitle(node: TreeNode): string {
  if (node.nodeType === "droplet") {
    if (node.claimStatus === "unclaimed") return "Become author!";
    return node.claimStatus === "claimed" ? "Being written" : "1 droplet";
  }
  const n = node.dropletCount ?? 0;
  return `${n} ${n === 1 ? "droplet" : "droplets"}`;
}

function hrefOf(node: TreeNode): string | null {
  if (node.href) return node.href;
  if (!node.slug) return null;
  return node.nodeType === "droplet" ? `/d/${node.slug}` : `/p/${node.slug}`;
}

/** A small island on the branch line. */
function IslandGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn("text-sea-route size-4", className)}
    >
      <ellipse
        cx="8"
        cy="10"
        rx="7"
        ry="4"
        className="fill-island-land stroke-current"
      />
      <circle cx="8" cy="6.5" r="3" className="fill-island-tree" />
    </svg>
  );
}

function BranchRow({ node }: { node: TreeNode }) {
  const locked = node.status === "locked";
  const href = hrefOf(node);
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="text-fg block text-sm font-medium break-words">
          {node.label}
        </span>
        <span className="text-muted block text-xs">{subtitle(node)}</span>
      </span>
      {node.branchType === "optional" && (
        <Badge variant="tag" className="shrink-0">
          Optional
        </Badge>
      )}
      {node.status === "completed" && (
        <Check
          className="text-success size-4 shrink-0"
          aria-label="Completed"
          role="img"
        />
      )}
      {locked && (
        <Lock
          className="text-subtle size-4 shrink-0"
          aria-label="Locked"
          role="img"
        />
      )}
    </>
  );
  const row = "flex items-start gap-2 rounded-md py-1 pr-1";

  return (
    <li className="relative pl-5">
      <IslandGlyph className="bg-canvas absolute top-1.5 -left-2" />
      {href && !locked ? (
        <Link href={href} className={cn(row, "hover:bg-subtle")}>
          {body}
        </Link>
      ) : (
        <div className={cn(row, locked && "opacity-60")}>{body}</div>
      )}
    </li>
  );
}

/** The 1px sea-route line between islands: across on wide screens, down on phones. */
function routeClass(index: number, last: number): string {
  const first = index === 0;
  const end = index === last;
  return cn(
    "pointer-events-none absolute bg-sea-route",
    // phones: vertical, left of the content
    "top-0 bottom-0 left-4 w-px sm:top-[140px] sm:bottom-auto sm:left-0 sm:h-px sm:w-full",
    first && "top-[140px] sm:left-1/2 sm:w-1/2",
    end && "bottom-auto h-[140px] sm:h-px sm:w-1/2",
    first && end && "sm:hidden",
  );
}

export function VoyageTreeMap({
  nodes,
  stats,
  showHere = false,
}: VoyageTreeMapProps) {
  if (nodes.length === 0) {
    return (
      <EmptyState
        className="min-h-[400px] border-dashed"
        icon={<Compass className="text-muted size-5" aria-hidden="true" />}
        title="Your voyage map will appear here"
        message="Add a playlist or droplet to start charting islands."
      />
    );
  }

  const mains = nodes
    .filter((n) => n.isMainPath)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  const branchesOf = (id: TreeNode["id"]) =>
    nodes
      .filter((n) => !n.isMainPath && n.parentId === id)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  const islandStats = new Map(stats?.islands.map((i) => [i.nodeId, i]));
  const scrolls = mains.length > SCROLL_AFTER_ISLANDS;
  const target = stats?.continueTarget;

  return (
    <section aria-label="Voyage map">
      {stats && (
        <p className="text-muted mb-6 text-center text-sm">
          {stats.labels.summary} · {stats.labels.islandsDone}
        </p>
      )}
      <div className={cn("sm:overflow-x-auto", scrolls && EDGE_FADE)}>
        <ol className="flex flex-col gap-10 sm:w-max sm:min-w-full sm:flex-row sm:gap-0">
          {mains.map((main, i) => {
            const info = islandStats.get(Number(main.id));
            const here = showHere && !!info?.isCurrent;
            const branches = branchesOf(main.id);
            return (
              <li
                key={main.id}
                aria-current={here ? "step" : undefined}
                className="relative flex flex-1 flex-col items-start pl-10 sm:min-w-[176px] sm:items-center sm:px-3 sm:pl-3"
              >
                <span
                  aria-hidden="true"
                  className={routeClass(i, mains.length - 1)}
                />
                <div className="relative">
                  <VoyageTreeIsland
                    label={main.label}
                    slug={main.slug}
                    href={main.href}
                    dropletCount={main.dropletCount}
                    status={main.status}
                    progress={info?.status}
                    stepNumber={i + 1}
                    nodeType={main.nodeType}
                    claimStatus={main.claimStatus}
                  />
                </div>
                {here && (
                  <div className="mt-2 flex flex-col items-start gap-2 sm:items-center">
                    <Badge variant="status" tone="review">
                      You are here
                    </Badge>
                    {target && stats?.labels.continueLabel && (
                      <Button
                        asChild
                        size="sm"
                        className="h-auto max-w-[176px] py-2 text-left whitespace-normal"
                      >
                        <Link href={target.href}>
                          <span className="break-words">
                            {stats.labels.continueLabel}
                          </span>
                        </Link>
                      </Button>
                    )}
                  </div>
                )}
                {branches.length > 0 && (
                  <ul className="border-sea-route relative mt-4 ml-2 w-full max-w-[176px] border-l">
                    {branches.map((b) => (
                      <BranchRow key={b.id} node={b} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
