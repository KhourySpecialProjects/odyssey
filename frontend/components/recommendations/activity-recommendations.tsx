"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useDismissablePicks } from "@/components/recommendations/recommendation-picks";
import { RecommendationCard } from "@/components/recommendations/recommendation-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Recommendation } from "@/types";

const PAGE = 6;
const GRID = "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3";

/** The For you tab's loading state. */
export function ActivityRecommendationsSkeleton() {
  return (
    <div aria-busy>
      <p className="sr-only">Loading recommendations</p>
      <ul aria-hidden className={GRID}>
        {Array.from({ length: PAGE }, (_, i) => (
          <li key={i}>
            <Skeleton className="h-64 rounded-lg" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** For you: Refresh pages through the loaded picks, and the dismiss button hides one for good. */
export function ActivityRecommendations({
  initialPicks,
}: {
  initialPicks: Recommendation[];
}) {
  const { picks, dismiss } = useDismissablePicks(initialPicks);
  const [start, setStart] = useState(0);
  const [announcement, setAnnouncement] = useState("");

  if (picks.length === 0) {
    return (
      <p className="text-muted text-sm">
        No picks right now.{" "}
        <Link href="/explore" className="text-accent-text underline">
          Explore droplets
        </Link>
      </p>
    );
  }

  // Shown from `start`, wrapping round, so a dismissed pick's place fills at once
  const from = start % picks.length;
  const shown = [...picks.slice(from), ...picks.slice(0, from)].slice(0, PAGE);

  return (
    <section className="flex flex-col gap-4">
      {picks.length > PAGE && (
        <div className="flex justify-end">
          {/* Always mounted with the button, so the first message is announced. */}
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setStart((s) => (s + PAGE) % picks.length);
              const count = Math.min(PAGE, picks.length);
              setAnnouncement(
                `Showing the next ${count} ${count === 1 ? "pick" : "picks"}`,
              );
            }}
          >
            <RefreshCw aria-hidden size={16} absoluteStrokeWidth />
            Refresh
          </Button>
        </div>
      )}
      <ul className={GRID}>
        {shown.map((pick) => (
          <RecommendationCard
            key={pick.droplet.id}
            recommendation={pick}
            onDismiss={dismiss}
          />
        ))}
      </ul>
    </section>
  );
}
