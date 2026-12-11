export type DraftStatus = "draft" | "review" | "changes" | "published" | "live";

type StatusInput = {
  status?: string | null;
  inReview?: boolean | null;
  originalDropletId?: number | null;
  /** The caller's `!!sentReview && !inReview` */
  changesRequested: boolean;
};

export const STATUS_LABEL: Record<DraftStatus, string> = {
  draft: "Draft",
  review: "In review",
  changes: "Changes requested",
  published: "Published",
  live: "Live copy edit",
};

export const STATUS_TONE: Record<
  DraftStatus,
  "neutral" | "review" | "changes" | "published" | "live"
> = {
  draft: "neutral",
  review: "review",
  changes: "changes",
  published: "published",
  live: "live",
};

export const LIVE_COPY_TITLE = "Editing a live copy.";
export const LIVE_COPY_BODY =
  "Students keep seeing the published version until your changes are approved.";
export const CHANGES_AUTHOR_HINT =
  "Make the changes, then resubmit for review.";

/** The pill's status: published, in review, changes requested, live copy, draft. */
export function draftStatus(i: StatusInput): DraftStatus {
  if (i.status === "published") return "published";
  if (i.inReview) return "review";
  if (i.changesRequested) return "changes";
  if (i.originalDropletId) return "live";
  return "draft";
}

/** The one banner to show; changes requested wins over live copy. */
export function draftBanner(i: StatusInput): "changes" | "live" | null {
  if (i.status === "published") return null;
  if (i.changesRequested) return "changes";
  return i.originalDropletId ? "live" : null;
}
