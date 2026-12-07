/**
 * Explore card subject colour (ODY-1032).
 *
 * Rules:
 * - The banner colour comes from the droplet's SUBJECT (one of eight), chosen
 *   deterministically from its TAGS only, never the title.
 * - No tag matches: fall back by focus area (technical -> tools,
 *   professional -> career, personal -> ethics), anything else -> tools.
 * - Subject colour is identity only. It never signals progress or status:
 *   achievement keeps amber, Completed keeps green.
 * - The focus-area dot and difficulty/tag pills stay neutral chips on the
 *   white card body, never on the banner.
 * Tokens: `.cov-<subject>` in app/globals.css; `.cov-emblem` draws the emblem.
 */

export type CardSubject =
  | "data"
  | "web"
  | "security"
  | "ai"
  | "eng"
  | "career"
  | "ethics"
  | "tools";

/** Priority order: when tags match several subjects, the first one wins. */
export const CARD_SUBJECTS: CardSubject[] = [
  "security",
  "ai",
  "data",
  "web",
  "eng",
  "ethics",
  "career",
  "tools",
];

/** Known tag slugs (those seen in the repo's fixtures and mocks). */
export const SUBJECT_BY_TAG: Record<string, CardSubject> = {
  javascript: "web",
  react: "web",
  python: "data",
  sql: "data",
  databases: "data",
  data: "data",
  "data-cleaning": "data",
  git: "tools",
};

const KEYWORDS: [RegExp, CardSubject][] = [
  [/databas|sql/, "data"],
  [/data|python|streamlit|analy|statist|pandas/, "data"],
  [/machine|learning|\bai\b|prompt|llm/, "ai"],
  [/crypt|secur/, "security"],
  [/cad|matlab|engineer|solidworks/, "eng"],
  [/ethic/, "ethics"],
  [/interview|communicat|career|product|resume/, "career"],
  [
    /web|html|css|javascript|typescript|react|internet|\bapp\b|ios|swift/,
    "web",
  ],
  [/git|version|terminal|linux|tool/, "tools"],
];

const FOCUS_FALLBACK: Record<string, CardSubject> = {
  technical: "tools",
  professional: "career",
  personal: "ethics",
};

type Tag = { slug?: string | null; name?: string | null };

function subjectOfTag(tag: Tag): CardSubject | null {
  const slug = (tag.slug ?? "").trim().toLowerCase();
  if (slug && SUBJECT_BY_TAG[slug]) return SUBJECT_BY_TAG[slug];
  // Separators become spaces so \b matches inside slugs like "intro-to-ai".
  const text = `${slug} ${(tag.name ?? "").trim().toLowerCase()}`.replace(
    /[-_]+/g,
    " ",
  );
  for (const [re, subject] of KEYWORDS) if (re.test(text)) return subject;
  return null;
}

export function cardTone(d: {
  tags?: Tag[] | null;
  focusArea?: string | null;
}): CardSubject {
  const found = new Set<CardSubject>();
  for (const tag of d.tags ?? []) {
    const s = subjectOfTag(tag);
    if (s) found.add(s);
  }
  for (const s of CARD_SUBJECTS) if (found.has(s)) return s;
  return FOCUS_FALLBACK[(d.focusArea ?? "").trim().toLowerCase()] ?? "tools";
}

// Written out in full so Tailwind's purge sees each class name (ODY-1039).
const TONE_CLASS: Record<CardSubject, string> = {
  data: "cov-data",
  web: "cov-web",
  security: "cov-security",
  ai: "cov-ai",
  eng: "cov-eng",
  career: "cov-career",
  ethics: "cov-ethics",
  tools: "cov-tools",
};

export const cardToneClass = (d: Parameters<typeof cardTone>[0]) =>
  TONE_CLASS[cardTone(d)];
