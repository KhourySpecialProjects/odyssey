import { X } from "lucide-react";
import {
  CardCover,
  CardTitleLink,
  ContentCard,
} from "@/components/explore/content-card";
import { RULE_ICONS } from "@/components/recommendations/recommendation-tile";
import { uppercaseFirstChar } from "@/lib/utils";
import type { Recommendation } from "@/types";

type RecommendationCardProps = {
  recommendation: Recommendation;
  /** Shows the Not interested button. Gets the droplet's numeric id. */
  onDismiss?: (dropletId: number) => void;
};

/** An Explore droplet card with the reason line above the title. */
export function RecommendationCard({
  recommendation: { droplet, reason, rule },
  onDismiss,
}: RecommendationCardProps) {
  const ReasonIcon = RULE_ICONS[rule];
  const lessonCount = droplet.lessons?.length ?? 0;
  const meta = [
    `${lessonCount} ${lessonCount === 1 ? "lesson" : "lessons"}`,
    droplet.difficulty ? uppercaseFirstChar(droplet.difficulty) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <ContentCard
      cover={<CardCover droplet={droplet} />}
      actions={
        onDismiss ? (
          <button
            type="button"
            aria-label={`Not interested in ${droplet.name}`}
            onClick={() => onDismiss(droplet.id)}
            className="bg-raised/80 text-muted hover:text-fg focus-visible:ring-focus flex h-8 w-8 items-center justify-center rounded-full shadow-xs focus-visible:ring-2 focus-visible:outline-none"
          >
            <X aria-hidden size={16} absoluteStrokeWidth />
          </button>
        ) : undefined
      }
      topRow={
        <p className="text-meta text-accent-text flex items-start gap-1.5 font-medium">
          <ReasonIcon
            aria-hidden
            size={14}
            absoluteStrokeWidth
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0 flex-1">{reason}</span>
        </p>
      }
      title={
        <CardTitleLink href={`/d/${droplet.slug}`}>
          {droplet.name}
        </CardTitleLink>
      }
      meta={<p className="text-muted text-sm">{meta}</p>}
    />
  );
}
