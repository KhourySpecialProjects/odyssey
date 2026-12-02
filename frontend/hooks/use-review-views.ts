"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CHANGED = "review-views-changed";

export const reviewViewsKey = (
  dropletId: number,
  round: number,
  reviewerId: number,
) => `review-viewed:${dropletId}:${round}:${reviewerId}`;

function read(key: string): number[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((id): id is number => Number.isInteger(id))
      : [];
  } catch {
    return [];
  }
}

function write(key: string, ids: Iterable<number>) {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Private mode or a full quota: the lesson shows as unviewed next visit
  }
}

/** Lesson ids this reviewer has opened in a review round (ODY-1004), in localStorage and shared across hook instances. */
export function useReviewViews({
  dropletId,
  round,
  reviewerId,
}: {
  dropletId: number;
  round: number;
  reviewerId: number;
}) {
  const key = reviewViewsKey(dropletId, round, reviewerId);
  const [viewed, setViewed] = useState<ReadonlySet<number>>(new Set());
  const viewedRef = useRef(viewed);
  viewedRef.current = viewed;

  useEffect(() => {
    // Views only grow, so a reload adds to what's held (storage may be unwritable)
    const reload = () =>
      setViewed((held) => {
        const added = read(key).filter((id) => !held.has(id));
        return added.length === 0 ? held : new Set([...held, ...added]);
      });
    setViewed(new Set(read(key)));
    const onChanged = (e: Event) => {
      if ((e as CustomEvent<string>).detail === key) reload();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) reload();
    };
    window.addEventListener(CHANGED, onChanged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHANGED, onChanged);
      window.removeEventListener("storage", onStorage);
    };
  }, [key]);

  const markViewed = useCallback(
    (id: number) => {
      if (viewedRef.current.has(id)) return;
      const merged = new Set([...read(key), ...viewedRef.current, id]);
      write(key, merged);
      viewedRef.current = merged;
      setViewed(merged);
      window.dispatchEvent(new CustomEvent(CHANGED, { detail: key }));
    },
    [key],
  );

  return { viewed, markViewed };
}
