/** @jest-environment node */
import fs from "fs";
import path from "path";
import * as ts from "typescript";

// Class-name guard: no purple scale, and the arbitrary hex colours only go down (ODY-537).
const ROOT = path.join(__dirname, "../..");
const SOURCE_DIRS = ["components", "app"];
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

const all = SOURCE_DIRS.flatMap((d) => sourceFiles(path.join(ROOT, d))).map(
  (f) => ({ file: path.relative(ROOT, f), strings: strings(f) }),
);

describe("tailwind class guard", () => {
  it("has no purple- classes", () => {
    const hits = all.filter((f) => f.strings.some((s) => /purple-/.test(s)));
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
