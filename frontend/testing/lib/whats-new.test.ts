/** @jest-environment node */
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { CHAIN_MAX } from "@/lib/cover-art";
import { AREAS, HIGHLIGHTS, OVERVIEW } from "@/lib/whats-new";

const PUBLIC = path.join(__dirname, "../../public");
const shots = HIGHLIGHTS.flatMap((h) => h.parts.map((p) => p.shot));

describe("What's new page content", () => {
  it("fits every headline feature on the chart, each with its own anchor", () => {
    expect(HIGHLIGHTS.length).toBeLessThanOrEqual(CHAIN_MAX);
    const ids = HIGHLIGHTS.map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(shots.map((s) => [s.src, s] as const))(
    "%s exists with the width and height the page declares",
    async (src, shot) => {
      const file = path.join(PUBLIC, src);
      expect(fs.existsSync(file)).toBe(true);
      const meta = await sharp(file).metadata();
      expect([meta.width, meta.height]).toEqual([shot.width, shot.height]);
      expect(shot.alt.length).toBeGreaterThan(20);
    },
  );

  it("links every highlight from exactly one overview pillar", () => {
    const linked = OVERVIEW.pillars.flatMap((p) => p.sections);
    expect(linked.sort()).toEqual(HIGHLIGHTS.map((h) => h.id).sort());
  });

  it("lists no item twice", () => {
    const items = [
      ...HIGHLIGHTS.flatMap((h) => h.parts.flatMap((p) => p.points)),
      ...AREAS.flatMap((a) => a.items),
    ];
    expect(new Set(items).size).toBe(items.length);
  });
});
