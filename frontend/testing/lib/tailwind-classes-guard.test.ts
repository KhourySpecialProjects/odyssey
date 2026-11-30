/** @jest-environment node */
import fs from "fs";
import path from "path";
import * as ts from "typescript";

// Class-name guard: no purple scale, no dead classes or px text sizes, and the hex colours only go down (ODY-537, ODY-539).
const ROOT = path.join(__dirname, "../..");
// Purple and the hex ratchet cover components and app; the class rules also scan lib and hooks.
const SOURCE_DIRS = ["components", "app"];
const CLASS_DIRS = [...SOURCE_DIRS, "lib", "hooks"];
// Known class names that generate no CSS, plus Tailwind v4 `bg-(--x)` syntax.
const DEAD_CLASS =
  /(?<![\w-])(?:flex-0|text-md|text-3lg|align-center|justify-left|font-regular|gap-0\.25|scale-x-80|-?translate-x-90|space-x-0\.4|(?:bg|border|text|fill|stroke|ring)-\(--[\w-]+\))(?![\w-])/;
// Arbitrary hex colours in class strings, e.g. bg-[#667085]. Lower to the new count as pages move to tokens.
const HEX_BASELINE = 1275;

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

  it("has no classes that generate no CSS", () => {
    const hits = wide.filter((f) => f.strings.some((s) => DEAD_CLASS.test(s)));
    expect(hits.map((f) => f.file)).toEqual([]);
  });

  it("has no px text sizes", () => {
    const hits = wide.filter((f) =>
      f.strings.some((s) => /(?<![\w-])text-\[[\d.]+px\]/.test(s)),
    );
    expect(hits.map((f) => f.file)).toEqual([]);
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
