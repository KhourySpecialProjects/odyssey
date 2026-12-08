import { readFileSync } from "fs";
import path from "path";
import {
  CARD_TONES,
  cardTone,
  cardToneClass,
  DEFAULT_TONE_CLASS,
} from "@/lib/card-tone";

describe("cardTone", () => {
  it("lists one tone per focus area and type", () => {
    expect([...CARD_TONES].sort()).toEqual([
      "personal-knowledge",
      "personal-skill",
      "professional-knowledge",
      "professional-skill",
      "technical-knowledge",
      "technical-skill",
    ]);
  });

  it.each([
    ["personal", "skill", "personal-skill"],
    ["personal", "knowledge", "personal-knowledge"],
    ["professional", "skill", "professional-skill"],
    ["professional", "knowledge", "professional-knowledge"],
    ["technical", "skill", "technical-skill"],
    ["technical", "knowledge", "technical-knowledge"],
    ["Personal", "SKILL", "personal-skill"],
  ])("%s %s -> %s", (focusArea, type, expected) => {
    expect(cardTone({ focusArea, type })).toBe(expected);
  });

  it.each([
    [{}, "technical-knowledge"],
    [{ focusArea: null, type: null }, "technical-knowledge"],
    [{ focusArea: "other", type: "skill" }, "technical-skill"],
    [{ focusArea: "personal", type: "other" }, "personal-knowledge"],
  ])("falls back for %j -> %s", (d, expected) => {
    expect(cardTone(d)).toBe(expected);
  });

  it("ignores tags and the title", () => {
    const d = {
      focusArea: "personal",
      type: "skill",
      tags: [{ slug: "python", name: "Python" }],
      name: "Machine learning",
    };
    expect(cardTone(d as never)).toBe("personal-skill");
  });
});

describe("cardToneClass (Tailwind purge)", () => {
  const source = readFileSync(
    path.join(__dirname, "../../lib/card-tone.ts"),
    "utf8",
  );

  it.each(CARD_TONES)('returns and writes out the literal "cov-%s"', (tone) => {
    const [focusArea, type] = tone.split("-");
    expect(cardToneClass({ focusArea, type })).toBe(`cov-${tone}`);
    expect(source).toContain(`"cov-${tone}"`);
  });

  it("defaults to the light technical tone", () => {
    expect(DEFAULT_TONE_CLASS).toBe("cov-technical-knowledge");
  });
});
