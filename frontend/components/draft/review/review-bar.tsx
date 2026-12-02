"use client";

import { useEffect, useState } from "react";
import { IconEye } from "@tabler/icons-react";
import type { Droplet } from "@/types";
import { DraftStatusPill } from "@/components/draft/draft-status-bar";
import { ContentActionButton } from "@/components/draft/metadata/content-action-button";
import { useSummaryNote } from "@/hooks/use-summary-note";
import { REVIEW_COPY, submittedLine, viewedLabel } from "@/lib/review-progress";
import { useReviewProgress } from "./review-progress-context";

/** The bar pinned to the bottom of the main column while reviewing (ODY-1004). ODY-1012 replaces its two buttons. */
export function ReviewBar({
  droplet,
  reviewId,
}: {
  droplet: Droplet;
  reviewId?: number | null;
}) {
  const progress = useReviewProgress();
  const { note } = useSummaryNote(reviewId);
  // Built after mount so the server and the browser agree on "now"
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    setLine(submittedLine(droplet, new Date()));
  }, [droplet]);

  return (
    <div className="bg-surface sticky bottom-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-6 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <DraftStatusPill droplet={droplet} />
        {line && <span className="text-ui text-muted">{line}</span>}
      </div>
      <p className="text-ui text-muted flex items-center gap-1.5">
        <IconEye className="size-4" aria-hidden />
        {viewedLabel(progress?.viewedCount ?? 0, progress?.total ?? 0)}
      </p>
      <div className="ml-auto flex items-center gap-2">
        <ContentActionButton
          droplet={droplet}
          actionType="sendFeedback"
          buttonText={REVIEW_COPY.requestChanges}
          variant="outline"
          initialNote={reviewId ? note : undefined}
        />
        <ContentActionButton
          droplet={droplet}
          actionType="publishWithReview"
          buttonText={REVIEW_COPY.approve}
          variant="brand"
        />
      </div>
    </div>
  );
}
