import { readFileSync } from "fs";
import path from "path";
import {
  CARD_SUBJECTS,
  cardTone,
  cardToneClass,
  type CardSubject,
} from "@/lib/card-tone";

const t = (...slugs: string[]) => slugs.map((slug) => ({ slug, name: slug }));

describe("cardTone", () => {
  it("lists the eight subjects", () => {
    expect([...CARD_SUBJECTS].sort()).toEqual([
      "ai",
      "career",
      "data",
      "eng",
      "ethics",
      "security",
      "tools",
      "web",
    ]);
  });

  it.each<[string, CardSubject]>([
    ["javascript", "web"],
    ["react", "web"],
    ["python", "data"],
    ["sql", "data"],
    ["databases", "data"],
    ["data", "data"],
    ["data-cleaning", "data"],
    ["git", "tools"],
  ])("explicit tag %s -> %s", (slug, expected) => {
    expect(cardTone({ tags: t(slug) })).toBe(expected);
  });

  it.each<[string, CardSubject]>([
    ["postgres-sql-tuning", "data"],
    ["pandas-tricks", "data"],
    ["machine-learning", "ai"],
    ["intro-to-ai", "ai"],
    ["llm-agents", "ai"],
    ["cryptography", "security"],
    ["web-security", "security"],
    ["solidworks", "eng"],
    ["ethics-in-tech", "ethics"],
    ["resume-writing", "career"],
    ["html-basics", "web"],
    ["swift", "web"],
    ["linux-terminal", "tools"],
  ])("keyword fallback %s -> %s", (slug, expected) => {
    expect(cardTone({ tags: t(slug) })).toBe(expected);
  });

  it("matches on the tag name when the slug says nothing", () => {
    expect(cardTone({ tags: [{ slug: "x1", name: "Machine Learning" }] })).toBe(
      "ai",
    );
  });

  it.each<[string[], CardSubject]>([
    [["react", "cryptography"], "security"],
    [["python", "machine-learning"], "ai"],
    [["react", "python"], "data"],
    [["git", "react"], "web"],
    [["solidworks", "resume-writing"], "eng"],
    [["resume-writing", "git"], "career"],
  ])("priority: %j -> %s (any order)", (slugs, expected) => {
    expect(cardTone({ tags: t(...slugs) })).toBe(expected);
    expect(cardTone({ tags: t(...[...slugs].reverse()) })).toBe(expected);
  });

  it.each<[string, CardSubject]>([
    ["technical", "tools"],
    ["professional", "career"],
    ["personal", "ethics"],
    ["Technical", "tools"],
    ["PROFESSIONAL", "career"],
  ])("no tags, focus %s -> %s", (focusArea, expected) => {
    expect(cardTone({ tags: [], focusArea })).toBe(expected);
    expect(cardTone({ focusArea })).toBe(expected);
  });

  it("unknown tag and no focus -> tools", () => {
    expect(cardTone({ tags: t("zzz") })).toBe("tools");
    expect(cardTone({})).toBe("tools");
    expect(cardTone({ tags: null, focusArea: null })).toBe("tools");
    expect(cardTone({ tags: t("zzz"), focusArea: "other" })).toBe("tools");
  });

  it("a matching tag beats the focus area", () => {
    expect(cardTone({ tags: t("react"), focusArea: "personal" })).toBe("web");
  });

  it("never uses the title", () => {
    const d = { title: "Machine learning with Python", name: "Security" };
    expect(cardTone({ ...d, tags: t("zzz") } as never)).toBe("tools");
  });

  it("is deterministic", () => {
    const d = { tags: t("react", "python", "cryptography"), focusArea: "x" };
    const first = cardTone(d);
    for (let i = 0; i < 5; i++) expect(cardTone(d)).toBe(first);
  });

  it("cardToneClass prefixes cov-", () => {
    expect(cardToneClass({ tags: t("python") })).toBe("cov-data");
    expect(cardToneClass({})).toBe("cov-tools");
  });
});

describe("cardToneClass (Tailwind purge)", () => {
  const source = readFileSync(
    path.join(__dirname, "../../lib/card-tone.ts"),
    "utf8",
  );

  const TAG_FOR: Record<CardSubject, string> = {
    data: "python",
    web: "react",
    security: "security",
    ai: "ai",
    eng: "matlab",
    career: "resume",
    ethics: "ethics",
    tools: "git",
  };

  it.each(CARD_SUBJECTS)("returns cov-%s for a %s droplet", (subject) => {
    expect(cardToneClass({ tags: t(TAG_FOR[subject]) })).toBe(`cov-${subject}`);
  });

  it.each(CARD_SUBJECTS)(
    'writes the literal "cov-%s" in card-tone.ts',
    (subject) => {
      expect(source).toContain(`"cov-${subject}"`);
    },
  );
});
