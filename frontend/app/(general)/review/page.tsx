import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { isAuthorizedUserAdmin, isContentEditor } from "@/lib/utils";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { getInReviewDroplets } from "@/lib/requests/droplet";
import { getReviewsAwaitingReply } from "@/lib/requests/reviews";
import { AwaitingReplyList } from "@/components/review/awaiting-reply-list";
import {
  ReviewQueueSkeleton,
  ReviewQueueTable,
} from "@/components/review/review-queue-table";
import { EmptyState } from "@/components/ui/empty-state";
import { IconClipboardList } from "@tabler/icons-react";

export const metadata: Metadata = {
  title: "Review",
  description: "Review draft droplets in Odyssey.",
};

export default async function CreateRoute() {
  const user = await getCurrentUser();
  if (
    !user ||
    !user.email ||
    (!isAuthorizedUserAdmin(user.roles) && !isContentEditor(user.roles))
  )
    redirect("/unauthorized");

  const [drafts, waiting] = await Promise.all([
    getInReviewDroplets(),
    getReviewsAwaitingReply(),
  ]);

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 py-4 md:px-[56px] md:py-8">
        <div className="mb-6">
          <h1 className="text-ink text-4xl leading-tight font-semibold tracking-tight">
            Review
          </h1>
          <p className="text-muted mt-3 text-sm md:text-xl">
            Newest submissions first. Read every lesson, then approve to publish
            or request changes with a comment.
          </p>
          <Link
            href="/docs/review"
            className="text-ui text-accent-text mt-2 inline-block underline-offset-2 hover:underline"
          >
            How reviewing works
          </Link>
        </div>

        <AwaitingReplyList rows={waiting.ok ? waiting.data : []} />

        <section aria-labelledby="review-queue-heading">
          <h2
            id="review-queue-heading"
            className="text-ink mb-3 text-lg font-semibold"
          >
            Submitted for review
          </h2>
          {!drafts || drafts.length === 0 ? (
            <EmptyState
              icon={
                <IconClipboardList
                  className="h-7 w-7 text-[#475569] dark:text-slate-400"
                  stroke={1.5}
                />
              }
              title="Nothing to review"
              message="No draft droplets are currently submitted for review."
            />
          ) : (
            <Suspense fallback={<ReviewQueueSkeleton />}>
              <ReviewQueueTable
                drafts={drafts}
                labelledBy="review-queue-heading"
              />
            </Suspense>
          )}
        </section>
      </div>
    </>
  );
}
