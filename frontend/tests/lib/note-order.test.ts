import { orderNotes } from "@/lib/note-order";
import type { Note } from "@/types";
import type { PlacedHighlight } from "@/lib/highlight-placement";

const hl = (id: number, blockId: number, start: number) =>
  ({ id, blockId, position: { start, end: start + 1 } }) as PlacedHighlight;
const general = (id: number) => ({ id }) as Note;
const linked = (id: number, highlightId: number, storedStart = 0) =>
  ({
    id,
    highlight: {
      id: highlightId,
      blockId: 1,
      position: { start: storedStart },
    },
  }) as Note;

const regions = [
  { id: 10, text: "" },
  { id: 20, sourceBlockIds: [21], text: "" },
];

const ids = (notes: Note[]) => notes.map((n) => n.id);

describe("orderNotes", () => {
  it.each([
    [
      "block order",
      [linked(1, 1), linked(2, 2)],
      [hl(1, 20, 0), hl(2, 10, 50)],
      [2, 1],
    ],
    [
      "offset order within a block",
      [linked(1, 1), linked(2, 2)],
      [hl(1, 10, 30), hl(2, 10, 5)],
      [2, 1],
    ],
    [
      "a grouped source block id ranks with its region",
      [linked(1, 1), linked(2, 2)],
      [hl(1, 21, 0), hl(2, 10, 0)],
      [2, 1],
    ],
    [
      "the placed position beats the stored one",
      [linked(1, 1, 5), linked(2, 2, 90)],
      [hl(1, 10, 80), hl(2, 10, 8)],
      [2, 1],
    ],
  ])("sorts linked notes by %s", (_, notes, placed, expected) => {
    expect(ids(orderNotes(notes, placed, regions).linked)).toEqual(expected);
  });

  it("puts notes whose highlight is not placed under detached", () => {
    const result = orderNotes(
      [linked(1, 1), linked(2, 2)],
      [hl(2, 10, 0)],
      regions,
    );
    expect(ids(result.linked)).toEqual([2]);
    expect(ids(result.detached)).toEqual([1]);
  });

  it("lists general notes newest first", () => {
    const result = orderNotes(
      [general(1), general(3), general(2)],
      [],
      regions,
    );
    expect(ids(result.general)).toEqual([3, 2, 1]);
  });
});
