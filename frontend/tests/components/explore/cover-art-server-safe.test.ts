/** @jest-environment node */
import fs from "fs";
import path from "path";

// The home hero renders CoverArt on the server; values from "use client" files arrive there as undefined.
const EXPLORE = path.join(__dirname, "../../../components/explore");
const isClientFile = (file: string) =>
  /^\s*["']use client["']/.test(fs.readFileSync(file, "utf8"));

function localImports(file: string): string[] {
  const src = fs.readFileSync(file, "utf8");
  return [
    ...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+["'](\.\/[^"']+)["']/gm),
  ]
    .map((m) =>
      [".tsx", ".ts"]
        .map((ext) => path.join(EXPLORE, m[1] + ext))
        .find((p) => fs.existsSync(p)),
    )
    .filter((p): p is string => Boolean(p));
}

it('CoverArt imports nothing at runtime from a "use client" file', () => {
  const coverArt = path.join(EXPLORE, "cover-art.tsx");
  expect(isClientFile(coverArt)).toBe(false);
  const clientDeps = localImports(coverArt).filter(isClientFile);
  expect(clientDeps.map((p) => path.basename(p))).toEqual([]);
});
