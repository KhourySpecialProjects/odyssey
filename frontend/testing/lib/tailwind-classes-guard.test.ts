/** @jest-environment node */
import fs from "fs";
import path from "path";
import * as ts from "typescript";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import tailwindConfig from "../../tailwind.config";

// Class-name guard: no purple scale, no dead classes or px text sizes, and the hex colours only go down (ODY-537, ODY-539).
const ROOT = path.join(__dirname, "../..");
// Purple and the hex ratchet cover components and app; the class rules also scan lib and hooks.
const SOURCE_DIRS = ["components", "app"];
const CLASS_DIRS = [...SOURCE_DIRS, "lib", "hooks"];
// Tailwind v4 `w-(--x)` syntax is not valid in v3.4, for any utility or variant.
const V4_SYNTAX = /(?<![\w-])[\w-]+-\(--[\w-]+\)/;
// Hook and library classes that are meant to generate no CSS.
const HOOK_CLASSES = new Set([
  "group",
  "peer",
  "note-block",
  "ph-no-capture",
  "grip-handle",
  "trash-icon",
  "chevron-toggle",
  "trigger-icon",
  "lesson-wrapper",
  "notes-bar",
  "quiz-rich-text-input",
  "inline-content",
]);
// Strings that look like utilities but are not classes: CSS names and ids, plus the runtime-built `bg-[${...}]` in notes-summary.
const NOT_CLASSES = new Set([
  "text-input",
  "my-new-url-slug",
  "col-resize",
  "bg-[",
  "font-family:",
  "border-radius:",
  "border-radius",
  "font-size",
  "content-length",
  "content-type",
  "self-paced",
]);
// Arbitrary rounded/shadow values. Page tickets lower this as they move to the scale.
const ROUNDED_SHADOW_BASELINE = 188;
// Tokens that look like a utility class: a Tailwind utility prefix, then a value (after any variants).
const UTILITY_PREFIX =
  "accent|align|animate|auto-cols|auto-rows|end|float|indent|inline|me|ms|pe|ps|skew|start|table|underline-offset|will-change|aspect|backdrop|basis|bg|blur|border|bottom|break|brightness|caret|col|columns|content|cursor|decoration|delay|divide|drop-shadow|duration|ease|fill|flex|font|from|gap|grid|grow|h|inset|items|justify|leading|left|line-clamp|list|m[trblxy]?|max-[hw]|min-[hw]|object|opacity|order|origin|outline|overflow|p[trblxy]?|place|pointer-events|right|ring|rotate|rounded|row|scale|scroll|select|self|shadow|shrink|size|snap|space|stroke|text|to|top|tracking|transition|translate|via|w|whitespace|z";
const CLASS_LIKE = new RegExp(
  `^(?:[\\w-]+:|\\[[^\\]]+\\]:)*!?-?(?:${UTILITY_PREFIX})-[\\w/.\\[\\]#%(),&>*@=$'{}:-]+$`,
);
// Arbitrary hex colours in class strings, e.g. bg-[#667085]. Lower to the new count as pages move to tokens.
const HEX_BASELINE = 1263;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory())
      return e.name === "node_modules" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

function strings(file: string): string[] {
  const text = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteralLike(n)) out.push(n.text);
    else if (
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n)
    )
      out.push(n.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

const scan = (dirs: string[]) =>
  dirs
    .flatMap((d) => sourceFiles(path.join(ROOT, d)))
    .map((f) => ({ file: path.relative(ROOT, f), strings: strings(f) }));
const all = scan(SOURCE_DIRS);
const wide = scan(CLASS_DIRS);

describe("tailwind class guard", () => {
  it("has no purple- classes", () => {
    const hits = all.filter((f) => f.strings.some((s) => /purple-/.test(s)));
    expect(hits.map((f) => f.file)).toEqual([]);
  });

  it("has no Tailwind v4 (--var) syntax", () => {
    const hits = wide.filter((f) => f.strings.some((s) => V4_SYNTAX.test(s)));
    expect(hits.map((f) => f.file)).toEqual([]);
  });

  it("has no classes that generate no CSS", async () => {
    const tokens = new Map<string, string>();
    for (const f of wide)
      for (const s of f.strings)
        for (const t of s.split(/\s+/))
          if (CLASS_LIKE.test(t) && !tokens.has(t)) tokens.set(t, f.file);
    const result = await postcss([
      tailwindcss({
        ...tailwindConfig,
        content: [{ raw: [...tokens.keys()].join(" "), extension: "html" }],
      }),
    ]).process("@tailwind utilities;", { from: undefined });
    // Class names in the CSS selectors, undoing CSS escapes (`\.`, `\2c `).
    const made = new Set(
      [...result.css.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+)/g)].map(
        (m) =>
          m[1].replace(/\\([0-9a-f]{1,6}) ?|\\(.)/g, (_, hex, ch) =>
            hex ? String.fromCodePoint(parseInt(hex, 16)) : ch,
          ),
      ),
    );
    const dead = [...tokens]
      .filter(
        ([t]) =>
          !made.has(t) &&
          !NOT_CLASSES.has(t) &&
          !HOOK_CLASSES.has(t.replace(/^.*:/, "")),
      )
      .map(([t, file]) => `${file}: ${t}`);
    expect(dead).toEqual([]);
  }, 60_000);

  it("has no px text sizes", () => {
    const hits = wide.filter((f) =>
      f.strings.some((s) => /(?<![\w-])text-\[(?:length:)?[\d.]+px\]/.test(s)),
    );
    expect(hits.map((f) => f.file)).toEqual([]);
  });

  it("does not add arbitrary rounded or shadow values", () => {
    const count = wide
      .flatMap((f) => f.strings)
      .reduce(
        (n, s) =>
          n + (s.match(/(?<![\w-])(?:rounded|shadow)-\[/g)?.length ?? 0),
        0,
      );
    // Ratchet: fails on a rise, and on a fall until the baseline is lowered to match.
    expect(count).toBe(ROUNDED_SHADOW_BASELINE);
  });

  it("does not add arbitrary hex colours", () => {
    const count = all
      .flatMap((f) => f.strings)
      .reduce(
        (n, s) => n + (s.match(/-\[#[0-9a-fA-F]{3,8}\]/g)?.length ?? 0),
        0,
      );
    // Ratchet: fails on a rise, and on a fall until the baseline is lowered to match.
    expect(count).toBe(HEX_BASELINE);
  });
});
