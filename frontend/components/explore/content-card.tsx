"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Briefcase, Code, Sprout, type LucideIcon } from "lucide-react";
import { IconHeart, IconHeartFilled } from "@tabler/icons-react";
import { toast } from "sonner";
import { cn, uppercaseFirstChar } from "@/lib/utils";
import { cardToneClass } from "@/lib/card-tone";
import { reminderProgress } from "@/lib/reminder-progress";
import { favoriteDroplet } from "@/lib/requests/droplet";
import type { Droplet } from "@/types";

/* ------------------------------------------------------------------ */
/* Shell: slots shared by droplet, playlist and voyage cards (ODY-1035) */
/* ------------------------------------------------------------------ */

export interface ContentCardProps {
  /** Banner at the top (use `CardCover`). Full bleed, 104px tall. */
  cover?: ReactNode;
  /** Small muted row above the title. */
  topRow?: ReactNode;
  /** The stretched link that makes the whole card clickable. */
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  tags?: ReactNode;
  /** Footer pinned to the bottom, with a top border. */
  progress?: ReactNode;
  /** Controls over the banner's top-right corner (e.g. the heart). */
  actions?: ReactNode;
  className?: string;
}

export function ContentCard({
  cover,
  topRow,
  title,
  description,
  meta,
  tags,
  progress,
  actions,
  className,
}: ContentCardProps) {
  return (
    <li
      className={cn(
        "bg-raised hover:border-strong relative flex h-full flex-col gap-3 rounded-lg border p-5 transition-colors",
        className,
      )}
    >
      {cover}
      {actions && <div className="absolute top-3 right-3 z-10">{actions}</div>}
      {topRow}
      {title}
      {description}
      <div className="mt-auto flex flex-col gap-3">
        {meta}
        {tags}
        {progress}
      </div>
    </li>
  );
}

/** Title as the card's stretched link: its ::after covers the whole card. */
export function CardTitleLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <h3 className="text-ink line-clamp-2 text-base leading-snug font-semibold">
      <Link
        href={href}
        className="focus-visible:after:ring-focus after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2"
      >
        {children}
      </Link>
    </h3>
  );
}

export const FOCUS_ICONS: Record<string, LucideIcon> = {
  technical: Code,
  professional: Briefcase,
  personal: Sprout,
};

/**
 * The banner: subject colour (identity only), a faint dotted route line and the
 * medal. The medal shows the picked badge's emblem, or a focus-area icon.
 */
export function CardCover({
  droplet,
  emblemUrl,
}: {
  droplet: Pick<Droplet, "tags" | "focusArea">;
  emblemUrl?: string | null;
}) {
  const FocusIcon = FOCUS_ICONS[droplet.focusArea] ?? Code;
  return (
    <div
      data-testid="card-cover"
      className={cn(
        cardToneClass(droplet),
        "bg-cov-sea relative -mx-5 -mt-5 h-[104px] flex-none overflow-hidden rounded-t-lg border-b",
      )}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 320 104"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M-10 84 C 60 20, 120 100, 190 52 S 300 40, 330 70"
          stroke="rgb(var(--cov-ink))"
          strokeOpacity="0.35"
          strokeWidth="2"
          strokeDasharray="2 6"
          strokeLinecap="round"
        />
      </svg>
      <div className="bg-cov-shallow ring-cov-core absolute top-1/2 right-[22%] flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full ring-2">
        {emblemUrl ? (
          <span
            data-testid="card-emblem"
            aria-hidden="true"
            className="cov-emblem block h-8 w-8"
            style={{ "--emblem": `url("${emblemUrl}")` } as React.CSSProperties}
          />
        ) : (
          <FocusIcon
            data-testid="card-focus-icon"
            aria-hidden="true"
            className="text-cov-ink h-7 w-7"
            strokeWidth={1.75}
          />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Droplet card                                                        */
/* ------------------------------------------------------------------ */

const MAX_TAGS = 2;

const pill =
  "bg-muted text-fg inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";

export interface DropletContentCardProps {
  droplet: Droplet & { ratingCount?: number };
  isEnrolled?: boolean;
  completedLessonIds?: number[];
  isFavorited?: boolean;
  /** Only passed where favouriting is available (signed in). */
  canFavorite?: boolean;
  /** SVG data URL from `emblemToDataUrl`, or null/undefined for no badge. */
  emblemUrl?: string | null;
}

export function DropletContentCard({
  droplet,
  isEnrolled = false,
  completedLessonIds = [],
  isFavorited: initialIsFavorited = false,
  canFavorite = false,
  emblemUrl,
}: DropletContentCardProps) {
  const [isFavorited, setIsFavorited] = useState(initialIsFavorited);
  const [pending, setPending] = useState(false);

  async function toggleFavorite() {
    if (pending) return;
    setPending(true);
    const next = !isFavorited;
    try {
      const result = await favoriteDroplet(droplet.id, next);
      if (result.success) {
        setIsFavorited(next);
        toast.success(
          next
            ? `${droplet.name} added to favorites!`
            : `${droplet.name} removed from favorites!`,
        );
      } else {
        toast.error("Failed to update favorite status");
      }
    } catch (error) {
      toast.error("An error occurred while updating favorites");
      console.error(error);
    } finally {
      setPending(false);
    }
  }

  const description = droplet.description
    ?.replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();

  const lessons = droplet.lessons ?? [];
  const lessonCount = lessons.length;
  const { nextLesson } = reminderProgress(
    lessons.map((l) => ({ ...l, orderIndex: l.orderIndex ?? 0 })),
    completedLessonIds,
  );
  const viewed = lessons.filter((l) => completedLessonIds.includes(l.id));
  const viewedCount = viewed.length;
  const isFinished = lessonCount > 0 && viewedCount >= lessonCount;
  const hasRating = !!droplet.averageRating;

  const tags = droplet.tags ?? [];
  const extraTags = tags.length - MAX_TAGS;

  const meta = (
    <p className="text-muted text-sm">
      {[
        `${lessonCount} ${lessonCount === 1 ? "lesson" : "lessons"}`,
        droplet.difficulty ? uppercaseFirstChar(droplet.difficulty) : null,
      ]
        .filter(Boolean)
        .join(" · ")}
      {" · "}
      {hasRating ? (
        <span>
          <span aria-hidden="true">★</span> {droplet.averageRating?.toFixed(1)}
          {droplet.ratingCount ? ` (${droplet.ratingCount})` : ""}
        </span>
      ) : (
        <span>No ratings yet</span>
      )}
    </p>
  );

  return (
    <ContentCard
      cover={<CardCover droplet={droplet} emblemUrl={emblemUrl} />}
      actions={
        canFavorite ? (
          <button
            type="button"
            aria-label="Favorite"
            disabled={pending}
            onClick={toggleFavorite}
            className="bg-raised/80 focus-visible:ring-focus flex h-8 w-8 items-center justify-center rounded-full shadow-xs focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
          >
            {isFavorited ? (
              <IconHeartFilled className="text-fg h-4 w-4" />
            ) : (
              <IconHeart className="text-fg h-4 w-4" stroke={1.8} />
            )}
          </button>
        ) : undefined
      }
      topRow={
        <p className="text-muted flex items-center gap-1.5 text-xs">
          <span
            aria-hidden="true"
            className={cn(
              "h-2 w-2 rounded-full",
              droplet.focusArea === "technical" && "bg-fa-technical",
              droplet.focusArea === "professional" && "bg-fa-professional",
              droplet.focusArea === "personal" && "bg-fa-personal",
            )}
          />
          <span>{uppercaseFirstChar(droplet.type)}</span>
        </p>
      }
      title={
        <CardTitleLink
          href={
            (droplet.status === "draft" ? "/draft" : "") + `/d/${droplet.slug}`
          }
        >
          {droplet.name}
        </CardTitleLink>
      }
      description={
        description ? (
          <p className="text-muted line-clamp-2 text-sm">{description}</p>
        ) : undefined
      }
      meta={meta}
      tags={
        tags.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
            {tags.slice(0, MAX_TAGS).map((tag) => (
              <li key={tag.id} className={pill}>
                {tag.name}
              </li>
            ))}
            {extraTags > 0 && (
              <li
                className={pill}
                aria-label={`${extraTags} more ${extraTags === 1 ? "tag" : "tags"}`}
              >
                +{extraTags}
              </li>
            )}
          </ul>
        ) : undefined
      }
      progress={
        isEnrolled && lessonCount > 0 ? (
          <div className="flex flex-col gap-1.5 border-t pt-3 text-sm">
            {isFinished ? (
              <p className="text-success font-medium">✓ Completed</p>
            ) : (
              <>
                <div
                  role="progressbar"
                  aria-label="Lesson progress"
                  aria-valuemin={0}
                  aria-valuemax={lessonCount}
                  aria-valuenow={viewedCount}
                  className="bg-muted h-1.5 overflow-hidden rounded-full"
                >
                  <div
                    className="bg-accent h-full rounded-full"
                    style={{ width: `${(viewedCount / lessonCount) * 100}%` }}
                  />
                </div>
                <p className="text-muted text-xs">
                  {viewedCount} of {lessonCount} lessons
                </p>
                {nextLesson && (
                  <p className="text-fg truncate text-sm">
                    Next: {nextLesson.name}
                  </p>
                )}
              </>
            )}
          </div>
        ) : undefined
      }
    />
  );
}
