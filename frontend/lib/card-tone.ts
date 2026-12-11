/**
 * Explore card colour (ODY-1046, replacing ODY-1032's subject colours).
 *
 * Rules:
 * - The banner colour comes from the droplet's FOCUS AREA and TYPE, one
 *   of ODY-1032's palettes each: technical is periwinkle (knowledge) or
 *   blue-green (skill), professional lavender or pink, personal sage or sand.
 * - Tags and the title never change the colour.
 * - A missing or unknown focus area counts as technical, and a missing or
 *   unknown type as knowledge.
 * - Card colour is identity only. It never signals progress or status:
 *   achievement keeps amber, Completed keeps green.
 * Tokens: `.cov-<focus>-<type>` in app/globals.css; `.cov-emblem` draws the
 * emblem.
 */

export const CARD_FOCUS_AREAS = [
  "personal",
  "professional",
  "technical",
] as const;
export const CARD_TYPES = ["skill", "knowledge"] as const;

export type CardTone =
  `${(typeof CARD_FOCUS_AREAS)[number]}-${(typeof CARD_TYPES)[number]}`;

export const CARD_TONES: CardTone[] = CARD_FOCUS_AREAS.flatMap((focus) =>
  CARD_TYPES.map((type) => `${focus}-${type}` as const),
);

const pick = <T extends string>(
  options: readonly T[],
  value: string | null | undefined,
  fallback: T,
): T => {
  const v = (value ?? "").trim().toLowerCase();
  return options.find((o) => o === v) ?? fallback;
};

export function cardTone(d: {
  focusArea?: string | null;
  type?: string | null;
}): CardTone {
  const focus = pick(CARD_FOCUS_AREAS, d.focusArea, "technical");
  return `${focus}-${pick(CARD_TYPES, d.type, "knowledge")}`;
}

// Written out in full so Tailwind's purge sees each class name (ODY-1039).
const TONE_CLASS: Record<CardTone, string> = {
  "personal-skill": "cov-personal-skill",
  "personal-knowledge": "cov-personal-knowledge",
  "professional-skill": "cov-professional-skill",
  "professional-knowledge": "cov-professional-knowledge",
  "technical-skill": "cov-technical-skill",
  "technical-knowledge": "cov-technical-knowledge",
};

/** The class for a card with no droplet to colour it by. */
export const DEFAULT_TONE_CLASS = TONE_CLASS["technical-knowledge"];

export const cardToneClass = (d: Parameters<typeof cardTone>[0]) =>
  TONE_CLASS[cardTone(d)];
