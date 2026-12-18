import { isEnrollmentComplete } from "@/lib/enrollment-completion";
import { getResumeTarget, type ResumeTarget } from "@/lib/droplet-resume";
import {
  voyageDropletIds,
  type CompletionCounts,
} from "@/lib/recommendations/rules";
import { voyageStats, type VoyageStats } from "@/lib/voyage-stats";
import type { Droplet, Enrollment, FocusArea, Voyage } from "@/types";

export type HeroDroplet = Droplet;

export type HomeHero =
  | {
      kind: "voyage";
      voyage: Voyage;
      stats: VoyageStats;
      completedNodeIds: number[];
    }
  | {
      kind: "droplet";
      droplet: HeroDroplet;
      target: ResumeTarget;
      href: string;
    }
  | { kind: "suggested"; voyage: Voyage; stats: VoyageStats; matched: boolean };

export type HeroInput = {
  enrollments: Enrollment[];
  voyageEnrollments: { voyageId: number; enrolledAt: string }[];
  completedNodeIds: number[];
  /** Published, unarchived voyages with their nodes. */
  voyages: Voyage[];
  focusAreas: FocusArea[];
  completions: CompletionCounts;
};

const time = (value: string | Date | null | undefined): number => {
  const ms = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(ms) ? 0 : ms;
};

const nodeInputs = (voyage: Voyage) =>
  (voyage.voyage_nodes ?? []) as Parameters<typeof voyageDropletIds>[0];

/** Most recent activity wins; a droplet inside an in-progress voyage folds into it; ties go to the voyage. */
export function pickHero(input: HeroInput): HomeHero | null {
  const done = new Set(input.completedNodeIds);
  const lastTouched = new Map(
    input.enrollments.map((e) => [e.droplet?.id, time(e.lastProgressDate)]),
  );

  let voyageHit: { hero: HomeHero; at: number } | null = null;
  const folded = new Set<number>();
  for (const { voyageId, enrolledAt } of input.voyageEnrollments) {
    const voyage = input.voyages.find((v) => v.id === voyageId);
    if (!voyage) continue;
    const stats = voyageStats(voyage, done);
    if (!stats.continueTarget) continue;
    const dropletIds = voyageDropletIds(nodeInputs(voyage));
    dropletIds.forEach((id) => folded.add(id));
    const at = Math.max(
      time(enrolledAt),
      ...dropletIds.map((id) => lastTouched.get(id) ?? 0),
    );
    if (!voyageHit || at > voyageHit.at) {
      voyageHit = {
        at,
        hero: {
          kind: "voyage",
          voyage,
          stats,
          completedNodeIds: input.completedNodeIds,
        },
      };
    }
  }

  let dropletHit: { hero: HomeHero; at: number } | null = null;
  for (const e of input.enrollments) {
    const droplet = e.droplet;
    if (!droplet || folded.has(droplet.id) || isEnrollmentComplete(e)) continue;
    const target = getResumeTarget(
      droplet.lessons,
      (e.viewedLessons ?? []).map((l) => l.id),
    );
    if (!target || target.kind !== "resume") continue;
    const at = time(e.lastProgressDate);
    if (!dropletHit || at > dropletHit.at) {
      dropletHit = {
        at,
        hero: {
          kind: "droplet",
          droplet,
          target,
          href: `/d/${droplet.slug}/${target.lesson.slug}`,
        },
      };
    }
  }

  if (voyageHit && dropletHit) {
    return dropletHit.at > voyageHit.at ? dropletHit.hero : voyageHit.hero;
  }
  const hit = voyageHit ?? dropletHit;
  if (hit) return hit.hero;

  const suggestion = suggestVoyage(input.voyages, {
    enrolledVoyageIds: input.voyageEnrollments.map((v) => v.voyageId),
    focusAreas: input.focusAreas,
    completions: input.completions,
  });
  if (!suggestion) return null;
  return {
    kind: "suggested",
    voyage: suggestion.voyage,
    stats: voyageStats(suggestion.voyage, new Set()),
    matched: suggestion.matched,
  };
}

function voyageFocusAreas(voyage: Voyage): FocusArea[] {
  const areas: FocusArea[] = [];
  for (const node of voyage.voyage_nodes ?? []) {
    if (node.droplet?.focusArea) areas.push(node.droplet.focusArea);
    for (const d of node.playlist?.droplets ?? []) {
      if (d.focusArea) areas.push(d.focusArea);
    }
  }
  return areas;
}

/** A voyage the student isn't in: best focus-area overlap, then popularity, then name. */
export function suggestVoyage(
  voyages: Voyage[],
  opts: {
    enrolledVoyageIds: number[];
    focusAreas: FocusArea[];
    completions: CompletionCounts;
  },
): { voyage: Voyage; matched: boolean } | null {
  const enrolled = new Set(opts.enrolledVoyageIds);
  const wanted = new Set(opts.focusAreas);
  const scored = voyages
    .filter((v) => !enrolled.has(v.id))
    .filter((v) => voyageStats(v, new Set()).continueTarget)
    .map((voyage) => ({
      voyage,
      overlap: new Set(voyageFocusAreas(voyage).filter((a) => wanted.has(a)))
        .size,
      popularity: voyageDropletIds(nodeInputs(voyage)).reduce(
        (sum, id) => sum + (opts.completions.get(id) ?? 0),
        0,
      ),
    }))
    .sort(
      (a, b) =>
        b.overlap - a.overlap ||
        b.popularity - a.popularity ||
        a.voyage.name.localeCompare(b.voyage.name),
    );
  const best = scored[0];
  return best ? { voyage: best.voyage, matched: best.overlap > 0 } : null;
}
