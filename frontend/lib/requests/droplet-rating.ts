import "server-only";
import { STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";
import { strapiEntryUrl } from "@/lib/strapi-document-id";

const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Writes a droplet's aggregate rating. Deliberately NOT a "use server" file:
 * this does no auth, so it must never be a public endpoint (ODY-504). Only
 * call it from code that computed `rating` itself (`changeEnrollmentRating`).
 */
export async function updateDropletAverageRating(
  rating: number,
  dropletId: number,
) {
  try {
    const clamped = Math.min(
      5,
      Math.max(0, Number.isFinite(rating) ? rating : 0),
    );
    const rounded = Math.round(clamped * 10) / 10;
    const response = await fetch(await strapiEntryUrl("droplets", dropletId), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
      body: JSON.stringify({
        data: {
          averageRating: rounded,
        },
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to update average rating");
    }
    // Intentionally no revalidation. This only writes the aggregate
    // averageRating, which may be up to the 900s TTL stale for everyone.
    // Flushing `droplets` + the global enrollments sweep here emptied the
    // explore/droplet/dashboard caches for every user on every rating. The
    // rater's own rating (and isComplete) is refreshed by
    // changeEnrollmentRating via the per-user enrollments tag.
    return { success: true };
  } catch (error) {
    console.error("Error updating average rating:", error);
    return { success: false, error };
  }
}
