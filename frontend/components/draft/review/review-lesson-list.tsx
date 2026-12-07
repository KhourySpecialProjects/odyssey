"use client";

import Link from "next/link";
import { IconChevronRight } from "@tabler/icons-react";
import type { Lesson, ReviewChanges } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { REVIEW_COPY, REVIEW_VIEW_PARAM } from "@/lib/review-progress";
import { useReviewProgress } from "./review-progress-context";

/** The numbered lessons a reviewer works through, each opening in Read mode (ODY-1004). */
export function ReviewLessonList({
  slug,
  lessons: unsorted,
  changes,
}: {
  slug: string;
  lessons: Pick<Lesson, "id" | "name" | "slug" | "orderIndex">[];
  changes: ReviewChanges | null;
}) {
  const viewed = useReviewProgress()?.viewed;
  const lessons = [...unsorted].sort((a, b) => a.orderIndex - b.orderIndex);
  const href = (lessonSlug: string) =>
    `/draft/d/${slug}/${lessonSlug}?${REVIEW_VIEW_PARAM}=read`;
  const start = lessons.find((l) => !viewed?.has(l.id)) ?? lessons[0];
  const changeOf = new Map(changes?.lessons.map((c) => [c.id, c.change]));

  return (
    <section className="mx-40 mb-8 group-data-[review-panel=open]:mx-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section font-semibold">
            {REVIEW_COPY.lessonsHeading}
          </h2>
          <p className="text-ui text-muted mt-1">{REVIEW_COPY.lessonsHelper}</p>
        </div>
        {start && (
          <Button asChild>
            <Link href={href(start.slug)}>{REVIEW_COPY.startReading}</Link>
          </Button>
        )}
      </div>
      <ol className="mt-4 divide-y rounded-lg border">
        {lessons.map((lesson, i) => {
          const change = changeOf.get(lesson.id);
          const showChip =
            changes?.liveCopy && (change === "changed" || change === "added");
          return (
            <li key={lesson.id}>
              <Link
                href={href(lesson.slug)}
                className="hover:bg-subtle flex items-center gap-3 px-4 py-3"
              >
                <span
                  aria-hidden
                  className="text-meta text-muted flex size-7 shrink-0 items-center justify-center rounded-full border"
                >
                  {i + 1}
                </span>
                <span className="text-ui min-w-0 flex-1 truncate">
                  {lesson.name}
                </span>
                {showChip && (
                  <Badge variant="status" tone="live">
                    {REVIEW_COPY.changed}
                  </Badge>
                )}
                <span className="text-meta text-muted">
                  {viewed?.has(lesson.id)
                    ? REVIEW_COPY.viewed
                    : REVIEW_COPY.notViewed}
                </span>
                <IconChevronRight className="text-muted size-4" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ol>
      {!!changes?.removed.length && (
        <p className="text-ui text-muted mt-3">
          {REVIEW_COPY.removed}
          {changes.removed.map((r) => r.title).join(", ")}
        </p>
      )}
    </section>
  );
}
