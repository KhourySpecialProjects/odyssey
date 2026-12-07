import { emblemToDataUrl } from "@/lib/badges/emblem";
import { getPickedBadges } from "@/lib/requests/droplet-badge";

const PICKED_LIMIT = 100;

/**
 * Emblem data URLs of the picked badges of these droplets, by droplet id.
 * Reads 100 ids at a time. A failed read (or unusable emblem) just leaves that
 * droplet out, so its card shows the focus-area icon.
 */
export async function getEmblemUrls(
  dropletIds: number[],
): Promise<Record<number, string>> {
  const ids = [...new Set(dropletIds)];
  const urls: Record<number, string> = {};
  for (let i = 0; i < ids.length; i += PICKED_LIMIT) {
    try {
      const result = await getPickedBadges(ids.slice(i, i + PICKED_LIMIT));
      if (!result.ok) {
        console.error("Explore badge read failed:", result.error);
        continue;
      }
      for (const badge of result.data) {
        const url = emblemToDataUrl(badge.emblemSvg);
        if (url) urls[badge.dropletId] = url;
      }
    } catch (error) {
      console.error("Explore badge read failed:", error);
    }
  }
  return urls;
}
