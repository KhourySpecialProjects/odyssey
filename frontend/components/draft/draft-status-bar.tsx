"use client";

import { IconMessage, IconStack2 } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Callout } from "@/components/ui/callout";
import { useSharedSentFeedback } from "@/components/draft/review/review-comments-context";
import {
  CHANGES_AUTHOR_HINT,
  LIVE_COPY_BODY,
  LIVE_COPY_TITLE,
  STATUS_LABEL,
  STATUS_TONE,
  draftBanner,
  draftStatus,
} from "@/lib/draft-status";
import { reviewerName } from "@/lib/review-comments";
import type { Droplet, User } from "@/types";

type BarProps = {
  droplet: Pick<Droplet, "status" | "inReview" | "originalDropletId">;
  user: Pick<User, "roles">;
  isAuthor: boolean;
};

/** The status, with changes requested once a sent review exists outside review. */
function useStatusInput(droplet: BarProps["droplet"]) {
  const feedback = useSharedSentFeedback();
  const changesRequested = !!feedback?.review && !droplet.inReview;
  return {
    feedback,
    input: {
      status: droplet.status,
      inReview: droplet.inReview,
      originalDropletId: droplet.originalDropletId,
      changesRequested,
    },
  };
}

export function DraftStatusPill({ droplet }: Pick<BarProps, "droplet">) {
  const { input } = useStatusInput(droplet);
  const s = draftStatus(input);
  return (
    <Badge variant="status" tone={STATUS_TONE[s]}>
      <span className="sr-only">Status: </span>
      {s === "live" && (
        <span
          aria-hidden="true"
          className="mr-1.5 size-1.5 rounded-full bg-current"
        />
      )}
      {STATUS_LABEL[s]}
    </Badge>
  );
}

export function DraftBanner({ droplet }: Pick<BarProps, "droplet">) {
  const { feedback, input } = useStatusInput(droplet);
  const banner = draftBanner(input);
  if (banner === "changes" && feedback?.review) {
    const note = feedback.review.summaryNote?.trim();
    return (
      <Callout
        tone="warning"
        role="status"
        icon={<IconMessage className="size-4" />}
        title={`Changes requested by ${reviewerName(feedback.review)}`}
      >
        {note && <p className="text-muted whitespace-pre-wrap">{note}</p>}
        {feedback.canAddress && (
          <p className="text-muted">{CHANGES_AUTHOR_HINT}</p>
        )}
      </Callout>
    );
  }
  if (banner === "live") {
    return (
      <Callout
        tone="info"
        role="note"
        icon={<IconStack2 className="size-4" />}
        title={LIVE_COPY_TITLE}
      >
        {LIVE_COPY_BODY}
      </Callout>
    );
  }
  return null;
}

/** Top of the main column: status pill and the one banner (ODY-535). */
export function DraftStatusBar({ droplet }: BarProps) {
  return (
    <div className="px-10 pt-4 md:px-40 group-data-[review-panel=open]:md:px-12">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <DraftStatusPill droplet={droplet} />
      </div>
      <div className="mt-3 empty:hidden">
        <DraftBanner droplet={droplet} />
      </div>
    </div>
  );
}
