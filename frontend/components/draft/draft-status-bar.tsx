"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconAlertCircle,
  IconCheck,
  IconLoader2,
  IconMessage,
  IconStack2,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { useSaveState } from "@/components/draft/save-state-context";
import { isFrozenFor } from "@/lib/review-roles";
import { SAVE_COPY, formatSavedAt } from "@/lib/save-state";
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

/** The save state beside the pill, with a hidden live region for failures. */
function SaveStateIndicator() {
  const save = useSaveState();
  const spanRef = useRef<HTMLSpanElement>(null);
  const kind = save?.summary.kind ?? "idle";
  const [message, setMessage] = useState("");
  const at = save?.summary.kind === "saved" ? save.summary.at : null;
  const errorSeen = useRef(false);
  // savedAt when the error began, and the latest savedAt seen outside an error.
  const errorBase = useRef<number | null>(null);
  const lastAt = useRef<number | null>(null);
  useEffect(() => {
    if (kind === "error") {
      if (!errorSeen.current) errorBase.current = lastAt.current;
      errorSeen.current = true;
      setMessage(SAVE_COPY.announceError);
      return;
    }
    if (kind === "saving") {
      setMessage("");
      return;
    }
    if (errorSeen.current) {
      errorSeen.current = false;
      // Only a newer save is a recovery; a clear is not.
      const recovered = at !== null && at > (errorBase.current ?? -Infinity);
      setMessage(recovered ? SAVE_COPY.announceSaved : "");
    }
    lastAt.current = at ?? lastAt.current;
  }, [kind, at]);
  if (!save) return null;
  const { summary, canRetry, retry } = save;
  return (
    <>
      <span
        ref={spanRef}
        tabIndex={-1}
        className="text-ui text-muted inline-flex items-center gap-1.5"
      >
        {summary.kind === "saving" && (
          <IconLoader2
            aria-hidden="true"
            className="size-3.5 animate-spin motion-reduce:animate-none"
          />
        )}
        {(summary.kind === "idle" || summary.kind === "saved") && (
          <IconCheck aria-hidden="true" className="size-3.5" />
        )}
        {summary.kind === "error" && (
          <IconAlertCircle
            aria-hidden="true"
            className="text-danger size-3.5"
          />
        )}
        {summary.kind === "idle" && SAVE_COPY.idle}
        {summary.kind === "saving" && SAVE_COPY.saving}
        {summary.kind === "saved" &&
          `${SAVE_COPY.saved} ${formatSavedAt(summary.at)}`}
        {summary.kind === "error" && SAVE_COPY.error}
      </span>
      {summary.kind === "error" && canRetry && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-1"
          onClick={() => {
            retry();
            spanRef.current?.focus();
          }}
        >
          {SAVE_COPY.retry}
        </Button>
      )}
      <span role="status" className="sr-only">
        {message}
      </span>
    </>
  );
}

/** Top of the main column: status pill and the one banner (ODY-535). */
export function DraftStatusBar({
  droplet,
  user,
  isAuthor,
  hidePill = false,
}: BarProps & {
  /** The reviewer's bottom bar shows the status instead */
  hidePill?: boolean;
}) {
  const frozen =
    droplet.status !== "published" &&
    isFrozenFor(user.roles, droplet.inReview, isAuthor);
  return (
    <div className="px-10 pt-4 md:px-40 group-data-[review-panel=open]:md:px-12">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {!hidePill && <DraftStatusPill droplet={droplet} />}
        {!frozen && <SaveStateIndicator />}
      </div>
      <div className="mt-3 empty:hidden">
        <DraftBanner droplet={droplet} />
      </div>
    </div>
  );
}
