import Link from "next/link";
import { Droplets, Map as MapIcon } from "lucide-react";
import { CoverArt } from "@/components/explore/cover-art";
import {
  VoyageCover,
  voyageFocusAreas,
} from "@/components/explore/voyage-content-card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cardToneClass } from "@/lib/card-tone";
import type { HomeHero } from "@/lib/home/hero";
import { cn, uppercaseFirstChar } from "@/lib/utils";
import type { Voyage } from "@/types";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const BROWSE_VOYAGES = "/explore?contentType=voyages";

function FocusDots({ areas }: { areas: string[] }) {
  return areas.map((fa) => (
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
  ));
}

function Shell({
  cover,
  label,
  icon,
  areas,
  title,
  description,
  children,
}: {
  cover: React.ReactNode;
  label: string;
  icon: React.ReactNode;
  areas: string[];
  title: string;
  description?: string | null;
  children: React.ReactNode;
}) {
  const text = description?.trim();
  return (
    <section
      aria-label="Up next"
      className="bg-raised flex flex-col overflow-hidden rounded-lg border sm:flex-row"
    >
      <div className="relative h-40 flex-none sm:h-auto sm:min-h-[200px] sm:w-[55%]">
        {cover}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="text-muted flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5">
            {icon}
            <span>{label}</span>
          </span>
          <FocusDots areas={areas} />
        </div>
        <h2 className="text-section text-ink font-semibold">{title}</h2>
        {text && <p className="text-muted line-clamp-2 text-sm">{text}</p>}
        {children}
      </div>
    </section>
  );
}

function ProgressRow({ value, text }: { value: number; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Progress value={value} className="bg-muted h-1.5" />
      <p className="text-meta text-muted">{text}</p>
    </div>
  );
}

function LinkButton({
  href,
  variant,
  children,
}: {
  href: string;
  variant?: "outline";
  children: React.ReactNode;
}) {
  return (
    <Button asChild variant={variant}>
      <Link href={href}>{children}</Link>
    </Button>
  );
}

const sea = "bg-cov-sea absolute inset-0 overflow-hidden";
const coverFill = "m-0 h-full rounded-none border-b-0";

function VoyageShell({
  voyage,
  completedNodeIds,
  label,
  children,
}: {
  voyage: Voyage;
  completedNodeIds: number[];
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Shell
      cover={
        <VoyageCover
          voyage={voyage}
          completedNodeIds={new Set(completedNodeIds)}
          className={cn(coverFill, "absolute inset-0 h-full")}
          fit="meet"
        />
      }
      label={label}
      icon={<MapIcon aria-hidden="true" size={14} />}
      areas={voyageFocusAreas(voyage)}
      title={voyage.name}
      description={voyage.description}
    >
      {children}
    </Shell>
  );
}

export function HeroCard({ hero }: { hero: HomeHero }) {
  if (hero.kind === "droplet") {
    const { droplet, target, href } = hero;
    const ratio = target.total ? target.completed / target.total : 0;
    return (
      <Shell
        cover={
          <div className={cn(cardToneClass(droplet), sea)}>
            <CoverArt
              slug={droplet.slug}
              focusArea={droplet.focusArea}
              progress={{ enrolled: true, complete: false, pct: ratio }}
              fit="meet"
            />
          </div>
        }
        label="Droplet in progress"
        icon={<Droplets aria-hidden="true" size={14} />}
        areas={droplet.focusArea ? [droplet.focusArea] : []}
        title={droplet.name}
        description={droplet.description}
      >
        <ProgressRow
          value={ratio * 100}
          text={`${target.completed} of ${target.total} lessons · next: ${target.lesson.name}`}
        />
        <div className="mt-auto flex flex-wrap gap-2">
          <LinkButton href={href}>Resume lesson</LinkButton>
          <LinkButton href={BROWSE_VOYAGES} variant="outline">
            Browse voyages
          </LinkButton>
        </div>
      </Shell>
    );
  }

  const { voyage, stats } = hero;
  const completedNodeIds =
    hero.kind === "voyage" ? hero.completedNodeIds : ([] as number[]);

  if (hero.kind === "voyage") {
    const { islands, islandsDone } = stats.counts;
    const next = stats.continueTarget;
    return (
      <VoyageShell
        voyage={voyage}
        completedNodeIds={completedNodeIds}
        label="Voyage in progress"
      >
        <ProgressRow
          value={islands ? (islandsDone / islands) * 100 : 0}
          text={`${islandsDone} of ${plural(islands, "island")}${next ? ` · next: ${next.title}` : ""}`}
        />
        <div className="mt-auto flex flex-wrap gap-2">
          <LinkButton href={next?.href ?? `/v/${voyage.slug}`}>
            Continue voyage
          </LinkButton>
        </div>
      </VoyageShell>
    );
  }

  return (
    <VoyageShell
      voyage={voyage}
      completedNodeIds={completedNodeIds}
      label="Suggested voyage"
    >
      <p className="text-meta text-muted">
        {plural(stats.counts.islands, "island")} ·{" "}
        {plural(stats.counts.droplets, "droplet")} ·{" "}
        {hero.matched
          ? "picked from the focus areas you chose"
          : "popular on Odyssey"}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <LinkButton href={`/v/${voyage.slug}`}>Start voyage</LinkButton>
        <LinkButton href={BROWSE_VOYAGES} variant="outline">
          Browse all voyages
        </LinkButton>
      </div>
    </VoyageShell>
  );
}
