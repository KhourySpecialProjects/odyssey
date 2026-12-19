/*
 * The landing film's script: one list of moments, played in order and looped.
 * Each moment names its scene, the chapter it illustrates, where the pretend
 * learner's cursor is and what each scene shows. Pure data, so the scenes and
 * the tests read the same story.
 */

export type SceneId = "logo" | "explore" | "lesson" | "badge" | "voyage";
export type ChapterId = "explore" | "lesson" | "mentor" | "streak" | "voyage";
export type OptionId = "every-student" | "enrolled" | "every-enrollment";
/** A `data-cursor-target` in one of the scenes. */
export type CursorTarget =
  | "search"
  | "card-0"
  | OptionId
  | "ask"
  | "source"
  | "rest";

export interface Frame {
  scene: SceneId;
  chapter: ChapterId | null;
  /** Where the cursor is or is gliding to; null hides it. */
  cursor: CursorTarget | null;
  /** The cursor presses at the start of this moment. */
  click: boolean;
  /** What the cursor is over, lit as a hover. */
  hover: CursorTarget | null;
  /** Logo: the boat sails off. */
  sailing: boolean;
  /** Explore: what's typed in search. */
  query: string;
  /** Lesson: the check-in answer chosen. */
  picked: OptionId | null;
  /** Lesson: Mentor has been asked about the wrong pick. */
  asked: boolean;
  /** Lesson: Mentor's reply is in; before it, Mentor shows it's thinking. */
  replied: boolean;
  /** Lesson: the cited passage glows. */
  flash: boolean;
  /** Voyage: islands finished. */
  reached: number;
  /** How long the moment shows, in ms. */
  hold: number;
}

const at = (p: Partial<Frame>): Frame => ({
  scene: "logo",
  chapter: null,
  cursor: null,
  click: false,
  hover: null,
  sailing: false,
  query: "",
  picked: null,
  asked: false,
  replied: false,
  flash: false,
  reached: 1,
  hold: 0,
  ...p,
});

export const WRONG: OptionId = "every-student";
export const RIGHT: OptionId = "enrolled";
export const QUERY = "data";

const explore = { scene: "explore", chapter: "explore" } as const;
const lesson = { scene: "lesson", chapter: "lesson" } as const;
const miss = { scene: "lesson", chapter: "mentor", picked: WRONG } as const;
const asked = { ...miss, asked: true } as const;
const answered = { ...asked, replied: true } as const;
const nearly = { ...answered, chapter: "streak" } as const;
const done = { ...nearly, picked: RIGHT } as const;

/**
 * About 37 s a loop. Each cursor move is a glide (800 ms), a hover (350 ms)
 * and a click.
 */
export const FRAMES: Frame[] = [
  // The Odyssey boat, then it sails off into the product
  at({ hold: 2600 }),
  at({ sailing: true, hold: 900 }),

  // Find a droplet: search, results, open one
  at({ ...explore, cursor: "search", hold: 1000 }),
  at({ ...explore, cursor: "search", click: true, hold: 400 }),
  // Typed a letter at a time, at a slightly uneven, human pace
  ...[140, 110, 130].map((hold, i) =>
    at({ ...explore, cursor: "search", query: QUERY.slice(0, i + 1), hold }),
  ),
  at({ ...explore, cursor: "search", query: QUERY, hold: 900 }),
  at({ ...explore, cursor: "card-0", query: QUERY, hold: 800 }),
  at({
    ...explore,
    cursor: "card-0",
    hover: "card-0",
    query: QUERY,
    hold: 350,
  }),
  at({ ...explore, cursor: "card-0", click: true, query: QUERY, hold: 500 }),

  // The lesson: a wrong pick, explained
  at({ ...lesson, cursor: "rest", hold: 1300 }),
  at({ ...lesson, cursor: WRONG, hold: 800 }),
  at({ ...lesson, cursor: WRONG, hover: WRONG, hold: 350 }),
  at({ ...lesson, cursor: WRONG, click: true, picked: WRONG, hold: 2400 }),

  // Mentor points back to the passage
  at({ ...miss, cursor: "ask", hold: 800 }),
  at({ ...miss, cursor: "ask", hover: "ask", hold: 350 }),
  // Your question goes up, Mentor thinks for a moment, then replies
  at({ ...asked, cursor: "ask", click: true, hold: 1100 }),
  at({ ...answered, cursor: "ask", hold: 1700 }),
  at({ ...answered, cursor: "source", hold: 800 }),
  at({ ...answered, cursor: "source", hover: "source", hold: 350 }),
  at({ ...answered, cursor: "source", click: true, flash: true, hold: 2000 }),

  // The right pick lights the streak, and the badge is yours
  at({ ...nearly, cursor: RIGHT, hold: 800 }),
  at({ ...nearly, cursor: RIGHT, hover: RIGHT, hold: 350 }),
  at({ ...done, cursor: RIGHT, click: true, hold: 2600 }),
  at({ ...done, scene: "badge", hold: 3000 }),

  // A voyage: the boat sails on to the next island
  at({ ...done, scene: "voyage", chapter: "voyage", hold: 1800 }),
  at({ ...done, scene: "voyage", chapter: "voyage", reached: 2, hold: 3000 }),
];

/** With reduced motion: the finished lesson, still. */
export const STILL = at({ ...done, chapter: null });

export const CHAPTERS: { id: ChapterId; label: string }[] = [
  { id: "explore", label: "Find a droplet" },
  { id: "lesson", label: "Check-ins teach back" },
  { id: "mentor", label: "Mentor points to the lesson" },
  { id: "streak", label: "Streaks and badges" },
  { id: "voyage", label: "Voyages" },
];

/**
 * Shown or not, while keeping its space. Inline, so the state is readable
 * without the stylesheet; visibility flips at the end of a fade out.
 */
export const show = (on: boolean) =>
  ({ opacity: on ? 1 : 0, visibility: on ? "visible" : "hidden" }) as const;
export const FADE =
  "transition-[opacity,visibility,transform,background-color] duration-300 ease-out motion-reduce:transition-none";
