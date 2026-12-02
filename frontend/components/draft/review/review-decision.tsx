"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { IconCheck, IconMessage } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { publishWithReview, sendFeedback } from "@/lib/requests/reviews";
import { reviewFailureMessage } from "@/lib/review-panel/failure-message";
import { isReviewerFor } from "@/lib/review-roles";
import type { Droplet, User } from "@/types";

const NOTE_MAX = 5000;

export const DECISION_COPY = {
  requestChanges: "Request changes",
  approve: "Approve & publish",
  approveTitle: "Approve and publish?",
  approveNew: "This publishes the droplet and closes your review.",
  approveLive:
    "This replaces the live droplet with this draft and closes your review.",
  requestDescription:
    "The draft goes back to its authors with your comments and confirmed scores.",
  commentLabel: "Comment for the authors",
  commentError: "Add a comment for the authors.",
  sending: "Sending…",
  feedbackSent: "Feedback sent",
  published: "Droplet published successfully!",
  feedbackFailed: "Error sending feedback",
  publishFailed: "Error publishing droplet",
} as const;

export type ReviewDecisionProps = {
  droplet: Pick<Droplet, "id" | "name" | "inReview" | "originalDropletId">;
  user: Pick<User, "roles">;
  isAuthor: boolean;
  disabledReason?: string;
  disabledReasonId?: string;
  initialNote?: string;
};

/** Approve & publish and Request changes for a non-author reviewer (ODY-1012). */
export function ReviewDecision({
  droplet,
  user,
  isAuthor,
  disabledReason,
  disabledReasonId,
  initialNote,
}: ReviewDecisionProps) {
  const router = useRouter();
  const [approveOpen, setApproveOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [note, setNote] = useState("");
  const [showError, setShowError] = useState(false);
  const [pending, setPending] = useState(false);
  const approveRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const formId = useId();
  const noteId = useId();
  const errorId = useId();

  useEffect(() => {
    if (requestOpen) {
      setNote(initialNote ?? "");
      setShowError(false);
    }
    // Only reset when the dialog opens, so typing isn't overwritten
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestOpen]);

  if (!droplet.inReview || !isReviewerFor(user.roles, true, isAuthor)) {
    return null;
  }

  const fail = (
    result: { error: string; message?: string | null },
    fallback: string,
  ): never => {
    // A conflict can mean this page is out of date (ODY-860)
    if (result.error === "conflict") router.refresh();
    const message = reviewFailureMessage(result, fallback);
    toast.error(message);
    throw new Error(message);
  };

  const approve = async () => {
    let result;
    try {
      result = await publishWithReview(droplet.id);
    } catch (error) {
      toast.error(DECISION_COPY.publishFailed);
      throw error;
    }
    if (!result.ok) return fail(result, DECISION_COPY.publishFailed);
    toast.success(DECISION_COPY.published);
    const slug = "slug" in result.data ? result.data.slug : null;
    router.push(slug ? `/d/${slug}` : "/my-content");
  };

  const submitRequest = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const trimmed = note.trim();
    if (!trimmed) {
      setShowError(true);
      noteRef.current?.focus();
      return;
    }
    setPending(true);
    try {
      let result;
      try {
        result = await sendFeedback(droplet.id, trimmed);
      } catch {
        toast.error(DECISION_COPY.feedbackFailed);
        return;
      }
      if (!result.ok) return fail(result, DECISION_COPY.feedbackFailed);
      toast.success(DECISION_COPY.feedbackSent);
      setRequestOpen(false);
      router.push("/review");
    } catch {
      // The toast is already shown; the dialog stays open
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          ref={requestRef}
          type="button"
          variant="outline"
          aria-describedby={disabledReasonId}
          onClick={() => setRequestOpen(true)}
        >
          <IconMessage className="mr-1.5 h-4 w-4" aria-hidden />
          {DECISION_COPY.requestChanges}
        </Button>
        <Button
          ref={approveRef}
          type="button"
          disabled={!!disabledReason}
          aria-describedby={disabledReasonId}
          onClick={() => setApproveOpen(true)}
        >
          <IconCheck className="mr-1.5 h-4 w-4" aria-hidden />
          {DECISION_COPY.approve}
        </Button>
      </div>

      <ConfirmDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title={DECISION_COPY.approveTitle}
        description={
          droplet.originalDropletId
            ? DECISION_COPY.approveLive
            : DECISION_COPY.approveNew
        }
        confirmLabel={DECISION_COPY.approve}
        onConfirm={approve}
        returnFocusRef={approveRef}
      />

      <ResponsiveDialog
        open={requestOpen}
        onOpenChange={(next) => {
          if (!pending) setRequestOpen(next);
        }}
        title={DECISION_COPY.requestChanges}
        description={DECISION_COPY.requestDescription}
        returnFocusRef={requestRef}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setRequestOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={pending}>
              {pending ? DECISION_COPY.sending : DECISION_COPY.requestChanges}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submitRequest} noValidate>
          <label
            htmlFor={noteId}
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            {DECISION_COPY.commentLabel}
          </label>
          <Textarea
            id={noteId}
            ref={noteRef}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={NOTE_MAX}
            rows={5}
            aria-required="true"
            aria-invalid={showError || undefined}
            aria-describedby={showError ? errorId : undefined}
            disabled={pending}
          />
          {showError && (
            <p
              id={errorId}
              className="mt-1 text-sm text-red-600 dark:text-red-400"
            >
              {DECISION_COPY.commentError}
            </p>
          )}
        </form>
      </ResponsiveDialog>
    </>
  );
}
