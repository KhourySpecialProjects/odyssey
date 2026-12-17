import "server-only";
import { cache } from "react";
import { getCoCompletion } from "@/lib/recommendations/co-completion";
import { getLearnerProfile } from "@/lib/learner-profile";
import { pickHero, type HomeHero } from "@/lib/home/hero";
import { getCachedVoyageEnrollmentsByUser } from "@/lib/requests/cached";
import { ENROLLMENT_POPULATES } from "@/lib/requests/enrollment-populates";
import { getEnrollmentsByAuthorizedUser } from "@/lib/requests/enrollment-server";
import {
  getExploreVoyages,
  getUserCompletedVoyageNodeIds,
} from "@/lib/requests/voyage-explore-server";

/** What the Home hero shows, or null (also on any failure). Cached per request so the hero and Mentor tab share one read. */
export const getHomeHero = cache(async function getHomeHero(
  userId: number,
): Promise<HomeHero | null> {
  try {
    const [enrollments, voyageEnrollments, completedNodeIds, voyages] =
      await Promise.all([
        getEnrollmentsByAuthorizedUser(userId, {
          fields: ["id", "isComplete", "isArchived", "lastProgressDate"],
          filters: {
            isArchived: { $eq: false },
            lastProgressDate: { $notNull: true },
          },
          sort: ["lastProgressDate:desc"],
          pagination: { pageSize: 50, page: 1 },
          populate: ENROLLMENT_POPULATES.hero,
        }),
        getCachedVoyageEnrollmentsByUser(userId),
        getUserCompletedVoyageNodeIds(userId),
        getExploreVoyages(),
      ]);

    const base = {
      enrollments,
      voyageEnrollments: voyageEnrollments.flatMap((e) =>
        e.voyage ? [{ voyageId: e.voyage.id, enrolledAt: e.enrolledAt }] : [],
      ),
      completedNodeIds,
      voyages,
      focusAreas: [],
      completions: new Map<number, number>(),
    };

    // The profile and popularity only matter for the suggested voyage.
    const progress = pickHero(base);
    if (progress && progress.kind !== "suggested") return progress;
    if (!progress) return null;
    const [profile, popularity] = await Promise.all([
      getLearnerProfile(userId),
      getCoCompletion(),
    ]);
    return pickHero({
      ...base,
      focusAreas: profile?.focusAreas ?? [],
      completions: popularity.completions,
    });
  } catch (error) {
    console.error("getHomeHero failed:", error);
    return null;
  }
});
