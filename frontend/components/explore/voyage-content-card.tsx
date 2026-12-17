import { Map as MapIcon } from "lucide-react";
import { cn, uppercaseFirstChar } from "@/lib/utils";
import { voyageStats } from "@/lib/voyage-stats";
import type { Voyage, VoyageNode } from "@/types";
import { cardToneClass, DEFAULT_TONE_CLASS } from "@/lib/card-tone";
import { Archipelago, type ChainStop } from "./archipelago";
import { CardTitleLink, ContentCard } from "./content-card";

const FOCUS_ORDER = ["technical", "professional", "personal"] as const;

export interface VoyageContentCardProps {
  voyage: Voyage;
  /** Voyage-node ids the learner has completed (empty when signed out). */
  completedNodeIds?: ReadonlySet<number>;
  href?: string;
  /** Picked-badge emblem data URLs by droplet id. */
  emblemUrls?: Record<number, string>;
}

function nodeTitle(node: VoyageNode): string {
  return node.droplet?.name ?? node.playlist?.name ?? node.label;
}

/** A main-path node as an island, in its own droplet's tone (a playlist's first droplet's). */
function nodeStop(
  node: VoyageNode,
  done: boolean,
  emblemUrls: Record<number, string>,
): Omit<ChainStop, "toneClass"> & { toneClass: string | null } {
  const droplet = node.droplet ?? node.playlist?.droplets?.[0];
  return {
    key: node.id,
    toneClass: droplet ? cardToneClass(droplet) : null,
    focusArea: droplet?.focusArea ?? "technical",
    emblemUrl: droplet ? emblemUrls[droplet.id] : undefined,
    done,
  };
}

/** Focus areas present in a voyage's droplets, in display order. */
export function voyageFocusAreas(voyage: Voyage) {
  const focus = new Set<string>();
  for (const n of voyage.voyage_nodes ?? []) {
    if (n.droplet?.focusArea) focus.add(n.droplet.focusArea);
    for (const d of n.playlist?.droplets ?? []) focus.add(d.focusArea);
  }
  return FOCUS_ORDER.filter((fa) => focus.has(fa));
}

/** The voyage's Archipelago banner: one island per main-path node. */
export function VoyageCover({
  voyage,
  completedNodeIds = new Set<number>(),
  emblemUrls = {},
  className,
  fit,
}: {
  voyage: Voyage;
  completedNodeIds?: ReadonlySet<number>;
  emblemUrls?: Record<number, string>;
  className?: string;
  fit?: "slice" | "meet";
}) {
  const nodes = voyage.voyage_nodes ?? [];
  const stats = voyageStats(voyage, completedNodeIds);
  const statusById = new Map(stats.islands.map((i) => [i.nodeId, i.status]));
  const rawStops = nodes
    .filter((n) => n.isMainPath)
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((n) => nodeStop(n, statusById.get(n.id) === "done", emblemUrls));
  const cardTone =
    rawStops.find((s) => s.toneClass)?.toneClass ?? DEFAULT_TONE_CLASS;
  const stops: ChainStop[] = rawStops.map((s) => ({
    ...s,
    toneClass: s.toneClass ?? cardTone,
  }));
  const started = nodes.some((n) => completedNodeIds.has(n.id));

  return (
    <Archipelago
      slug={voyage.slug}
      stops={stops}
      toneClass={cardTone}
      started={started}
      className={className}
      fit={fit}
    />
  );
}

export function VoyageContentCard({
  voyage,
  completedNodeIds = new Set<number>(),
  href,
  emblemUrls = {},
}: VoyageContentCardProps) {
  const nodes = voyage.voyage_nodes ?? [];
  const stats = voyageStats(voyage, completedNodeIds);
  const mains = nodes
    .filter((n) => n.isMainPath)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  const titleById = new Map(mains.map((n) => [n.id, nodeTitle(n)]));
  const focusAreas = voyageFocusAreas(voyage);

  const started = nodes.some((n) => completedNodeIds.has(n.id));
  const here = stats.islands.find((i) => i.isCurrent);
  const hereTitle = here ? titleById.get(here.nodeId) : undefined;
  const unclaimed = nodes.filter(
    (n) => n.nodeType === "droplet" && n.claimStatus === "unclaimed",
  ).length;

  const description = voyage.description?.trim();

  return (
    <ContentCard
      cover={
        <VoyageCover
          voyage={voyage}
          completedNodeIds={completedNodeIds}
          emblemUrls={emblemUrls}
        />
      }
      topRow={
        <div className="text-muted flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5">
            <MapIcon aria-hidden="true" size={14} />
            <span>Voyage</span>
          </span>
          {focusAreas.map((fa) => (
            <span
              key={fa}
              data-testid="focus-dot"
              title={uppercaseFirstChar(fa)}
              aria-hidden="true"
              className={cn(
                "h-2 w-2 rounded-full",
                fa === "technical" && "bg-fa-technical",
                fa === "professional" && "bg-fa-professional",
                fa === "personal" && "bg-fa-personal",
              )}
            />
          ))}
        </div>
      }
      title={
        <CardTitleLink href={href ?? `/v/${voyage.slug}`}>
          {voyage.name}
        </CardTitleLink>
      }
      description={
        description ? (
          <p className="text-muted line-clamp-1 text-sm">{description}</p>
        ) : undefined
      }
      meta={
        <>
          <p className="text-muted text-sm">
            {stats.counts.islands === 0
              ? "No content yet"
              : stats.labels.summary}
            {unclaimed > 0 && ` · ${unclaimed} unclaimed`}
          </p>
        </>
      }
      progress={
        started ? (
          <div className="flex flex-col gap-1 border-t pt-3 text-sm">
            <p className="text-muted text-xs">{stats.labels.islandsDone}</p>
            {hereTitle && (
              <p className="text-fg truncate text-sm">
                You are here: {hereTitle}
              </p>
            )}
          </div>
        ) : undefined
      }
    />
  );
}
