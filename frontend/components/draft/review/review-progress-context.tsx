"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import type { Lesson } from "@/types";
import { useReviewViews } from "@/hooks/use-review-views";

type ReviewProgress = {
  viewed: ReadonlySet<number>;
  viewedCount: number;
  total: number;
};

const ReviewProgressContext = createContext<ReviewProgress | null>(null);

/** Marks the open lesson viewed and shares "Viewed n of N" with the bar and the lesson list (ODY-1004). */
export function ReviewProgressProvider({
  dropletId,
  round,
  reviewerId,
  lessons,
  children,
}: {
  dropletId: number;
  round: number;
  reviewerId: number;
  lessons: Pick<Lesson, "id" | "slug">[];
  children: React.ReactNode;
}) {
  const { lessonSlug } = useParams<{ lessonSlug?: string }>();
  const { viewed, markViewed } = useReviewViews({
    dropletId,
    round,
    reviewerId,
  });

  const currentId = lessonSlug
    ? lessons.find((l) => l.slug === lessonSlug)?.id
    : undefined;
  useEffect(() => {
    if (currentId != null) markViewed(currentId);
  }, [currentId, markViewed]);

  const value = useMemo(
    () => ({
      viewed,
      viewedCount: lessons.filter((l) => viewed.has(l.id)).length,
      total: lessons.length,
    }),
    [viewed, lessons],
  );

  return (
    <ReviewProgressContext.Provider value={value}>
      {children}
    </ReviewProgressContext.Provider>
  );
}

/** The reviewer's progress, or null outside a review. */
export function useReviewProgress() {
  return useContext(ReviewProgressContext);
}
