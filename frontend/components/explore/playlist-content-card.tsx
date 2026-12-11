"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Layers } from "lucide-react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { cn, getDueDateBadgeColor, uppercaseFirstChar } from "@/lib/utils";
import { archivePlaylist } from "@/lib/requests/playlist";
import { ArchiveButton } from "@/components/ui/archive-button";
import { Badge } from "@/components/ui/badge";
import type { Playlist } from "@/types";
import { Archipelago, dropletStops, firstToneClass } from "./archipelago";
import { CardTitleLink, ContentCard } from "./content-card";

const FOCUS_ORDER = ["technical", "professional", "personal"] as const;

export interface PlaylistContentCardProps {
  playlist: Playlist;
  completedLessonIds?: number[];
  emblemUrls?: Record<number, string>;
  dueDate?: string;
  isCreator?: boolean;
  isArchived?: boolean;
}

function dueLabel(dueDate: string): string | null {
  const due = DateTime.fromISO(dueDate);
  const today = DateTime.local().startOf("day");
  const daysUntil = Math.ceil(due.startOf("day").diff(today, "days").days);
  if (daysUntil <= -2) return null;
  if (due.toISODate() === DateTime.local().toISODate()) return "Due today!";
  if (daysUntil === 1) return "Due in 1 day";
  if (daysUntil > 0) return `Due in ${daysUntil} days`;
  return "Late!";
}

function dueDays(dueDate: string): number {
  const today = DateTime.local().startOf("day");
  return Math.ceil(
    DateTime.fromISO(dueDate).startOf("day").diff(today, "days").days,
  );
}

export function PlaylistContentCard({
  playlist,
  completedLessonIds = [],
  emblemUrls = {},
  dueDate,
  isCreator = false,
  isArchived = false,
}: PlaylistContentCardProps) {
  const router = useRouter();
  // Optimistic: the icon flips at once, then re-syncs with fresh server data.
  const [archived, setArchived] = useState(isArchived);
  useEffect(() => setArchived(isArchived), [isArchived]);

  async function changeVisibility() {
    const next = !archived;
    setArchived(next);
    try {
      const result = await archivePlaylist(playlist, next);
      if (result.success) {
        toast.success(
          next
            ? `${playlist.name} is now archived!`
            : `${playlist.name} is now unarchived!`,
        );
        router.refresh();
      } else {
        setArchived(!next);
        toast.error("Failed to update playlist visibility");
      }
    } catch (error) {
      setArchived(!next);
      toast.error("An error occurred while updating the playlist");
      console.error(error);
    }
  }

  const droplets = playlist.droplets ?? [];
  const lessonIds = droplets.flatMap((d) => d.lessons?.map((l) => l.id) ?? []);
  const completed = new Set(completedLessonIds);
  const viewedCount = lessonIds.filter((id) => completed.has(id)).length;
  const started = viewedCount > 0;
  const finishedIds = new Set(
    droplets
      .filter(
        (d) =>
          (d.lessons?.length ?? 0) > 0 &&
          d.lessons!.every((l) => completed.has(l.id)),
      )
      .map((d) => d.id),
  );
  const nextDroplet = started
    ? droplets.find(
        (d) => (d.lessons?.length ?? 0) > 0 && !finishedIds.has(d.id),
      )
    : undefined;

  const focusAreas = FOCUS_ORDER.filter((fa) =>
    droplets.some((d) => d.focusArea === fa),
  );

  const description = playlist.description
    ?.replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();

  const due = dueDate ? dueLabel(dueDate) : null;

  const meta = [
    `${droplets.length} ${droplets.length === 1 ? "droplet" : "droplets"}`,
    `${lessonIds.length} ${lessonIds.length === 1 ? "lesson" : "lessons"}`,
    playlist.duration ? uppercaseFirstChar(playlist.duration) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <ContentCard
      cover={
        <Archipelago
          slug={playlist.slug}
          stops={dropletStops(droplets, emblemUrls, finishedIds)}
          toneClass={firstToneClass(droplets)}
          started={started}
        />
      }
      actions={
        isCreator ? (
          <ArchiveButton isArchived={archived} onToggle={changeVisibility} />
        ) : undefined
      }
      topRow={
        <div className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="flex items-center gap-1.5">
            <Layers aria-hidden="true" size={14} />
            <span>Playlist</span>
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
          {due && dueDate && (
            <Badge
              className={cn(
                "ml-auto",
                getDueDateBadgeColor(dueDays(dueDate), true),
              )}
              variant="outline"
            >
              <Clock size={15} className="mr-1" />
              {due}
            </Badge>
          )}
        </div>
      }
      title={
        <CardTitleLink href={`/p/${playlist.slug}`}>
          {playlist.name}
        </CardTitleLink>
      }
      description={
        description ? (
          <p className="text-muted line-clamp-2 text-sm">{description}</p>
        ) : undefined
      }
      meta={<p className="text-muted text-sm">{meta}</p>}
      progress={
        started && lessonIds.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-t pt-3 text-sm">
            <div
              role="progressbar"
              aria-label="Lesson progress"
              aria-valuemin={0}
              aria-valuemax={lessonIds.length}
              aria-valuenow={viewedCount}
              className="bg-muted h-1.5 overflow-hidden rounded-full"
            >
              <div
                className="bg-accent h-full rounded-full"
                style={{ width: `${(viewedCount / lessonIds.length) * 100}%` }}
              />
            </div>
            <p className="text-muted text-xs">
              {viewedCount} of {lessonIds.length} lessons
            </p>
            {nextDroplet ? (
              <p className="text-fg truncate text-sm">
                Next: {nextDroplet.name}
              </p>
            ) : (
              <p className="text-success font-medium">✓ Completed</p>
            )}
          </div>
        ) : undefined
      }
    />
  );
}
