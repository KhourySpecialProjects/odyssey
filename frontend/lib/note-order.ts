import type { Note } from "@/types";
import type {
  HighlightBlock,
  PlacedHighlight,
} from "@/lib/highlight-placement";

export type OrderedNotes = {
  general: Note[];
  linked: Note[];
  detached: Note[];
};

/** Region index in the lesson that holds this block id, or a rank after all of them. */
function regionRank(blockId: number, regions: HighlightBlock[]): number {
  const index = regions.findIndex(
    (r) => r.id === blockId || !!r.sourceBlockIds?.includes(blockId),
  );
  return index === -1 ? regions.length : index;
}

/**
 * General notes newest first, then notes on placed highlights in lesson order,
 * then notes whose highlight is not on the page.
 */
export function orderNotes(
  notes: Note[],
  placed: PlacedHighlight[],
  regions: HighlightBlock[],
): OrderedNotes {
  const placedById = new Map(placed.map((h) => [h.id, h]));
  const general: Note[] = [];
  const detached: Note[] = [];
  const linked: { note: Note; rank: number; start: number }[] = [];

  for (const note of notes) {
    if (!note.highlight) {
      general.push(note);
      continue;
    }
    const spot =
      note.highlight.id === undefined
        ? undefined
        : placedById.get(note.highlight.id);
    if (!spot) detached.push(note);
    else
      linked.push({
        note,
        rank: regionRank(spot.blockId, regions),
        start: spot.position.start,
      });
  }

  linked.sort(
    (a, b) => a.rank - b.rank || a.start - b.start || a.note.id - b.note.id,
  );
  return {
    general: general.sort((a, b) => b.id - a.id),
    linked: linked.map((l) => l.note),
    // Oldest first: they have no place in the lesson, so creation order is the stable choice
    detached: detached.sort((a, b) => a.id - b.id),
  };
}
