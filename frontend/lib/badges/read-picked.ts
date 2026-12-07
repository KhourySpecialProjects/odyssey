import { getPickedBadges } from "@/lib/requests/droplet-badge";
import type { PickedBadge } from "@/types/droplet-badge";

const PICKED_LIMIT = 100;

/** The picked badges of these droplets, 100 ids at a time; null when any read fails. */
export async function readPickedBadges(
  dropletIds: number[],
): Promise<PickedBadge[] | null> {
  const badges: PickedBadge[] = [];
  for (let i = 0; i < dropletIds.length; i += PICKED_LIMIT) {
    const result = await getPickedBadges(dropletIds.slice(i, i + PICKED_LIMIT));
    if (!result.ok) {
      console.error("Picked badges read failed:", result.error);
      return null;
    }
    badges.push(...result.data);
  }
  return badges;
}
