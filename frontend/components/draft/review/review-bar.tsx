"use client";

import { useEffect, useId, useState } from "react";
import { IconEye } from "@tabler/icons-react";
import type { Droplet, User } from "@/types";
import { DraftStatusPill } from "@/components/draft/draft-status-bar";
import { useSummaryNote } from "@/hooks/use-summary-note";
import { submittedLine, viewedLabel } from "@/lib/review-progress";
import { ReviewDecision } from "./review-decision";
import { useReviewChanges } from "./review-changes-context";
import { useReviewProgress } from "./review-progress-context";

/** The bar pinned to the bottom of the main column while reviewing (ODY-1004). Its two buttons are ReviewDecision (ODY-1012). */
export function ReviewBar({
  droplet,
  reviewId,
  user,
  isAuthor,
  disabledReason,
}: {
  droplet: Droplet;
  reviewId?: number | null;
  user: Pick<User, "roles">;
  isAuthor: boolean;
  /** Why Approve & publish is off, from publishBlockedReason */
  disabledReason?: string;
}) {
  const reasonId = useId();
  const progress = useReviewProgress();
  const changes = useReviewChanges();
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
      <div className="ml-auto">
        {disabledReason && (
          <p id={reasonId} className="sr-only">
            {disabledReason}
          </p>
        )}
        <ReviewDecision
          droplet={droplet}
          user={user}
          isAuthor={isAuthor}
          disabledReason={disabledReason}
          disabledReasonId={disabledReason ? reasonId : undefined}
          initialNote={reviewId ? note : undefined}
          changes={changes}
          viewed={
            progress
              ? { viewed: progress.viewedCount, total: progress.total }
              : undefined
          }
        />
      </div>
    </div>
  );
}
