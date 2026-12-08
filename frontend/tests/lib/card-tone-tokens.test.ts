import fs from "fs";
import path from "path";
import { CARD_TONES } from "@/lib/card-tone";

const css = fs.readFileSync(
  path.join(__dirname, "../../app/globals.css"),
  "utf8",
);
const NAMES = ["sea", "shallow", "land", "core", "ink"] as const;

function token(selector: string, variable: string) {
  const esc = selector.replace(/[.]/g, "\\.");
  const block = new RegExp(`(?:^|\\n)\\s*${esc}\\s*\\{([^}]*)\\}`).exec(css);
  expect(block).not.toBeNull();
  const m = new RegExp(`${variable}:\\s*(\\d+) (\\d+) (\\d+);`).exec(block![1]);
  expect(m).not.toBeNull();
  return [Number(m![1]), Number(m![2]), Number(m![3])];
}
const channels = (selector: string, name: string) =>
  token(selector, `--cov-${name}`);

const lum = ([r, g, b]: number[]) => {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each([
  ["light", (s: string) => `.cov-${s}`, ":root"],
  ["dark", (s: string) => `.dark .cov-${s}`, ".dark"],
])("cov tokens (%s)", (_mode, sel, root) => {
  it.each(CARD_TONES)("%s defines all 5 channels", (s) => {
    for (const n of NAMES) {
      channels(sel(s), n).forEach((v) => {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(255);
      });
    }
  });

  // The emblem and the focus-area icon are drawn on a raised-colour disc
  // (BadgeDisc), so that is the background they must stand out from.
  it.each(CARD_TONES)("%s ink on the badge disc is >= 4.5:1", (s) => {
    expect(
      contrast(channels(sel(s), "ink"), token(root, "--bg-raised")),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("emblem rule", () => {
  // Documented, not enforced: the emblem sits on `sea`, never on `land`,
  // where ink can fall below 3:1 in dark.
  it("fills the mask with the card's ink", () => {
    expect(css).toMatch(/\.cov-emblem\s*\{[^}]*rgb\(var\(--cov-ink\)\)/);
    expect(css).not.toMatch(/\.cov-emblem\s*\{[^}]*--cov-land/);
  });
});

describe("shared cover tokens", () => {
  it.each(["--cov-sand", "--cov-flag"])(
    "%s is defined in :root and .dark",
    (t) => {
      const re = (sel: string) =>
        new RegExp(`(?:^|\\n)${sel}\\s*\\{[^}]*${t}:\\s*\\d+ \\d+ \\d+;`);
      expect(css).toMatch(re(":root"));
      expect(css).toMatch(re("\\.dark"));
    },
  );
});
