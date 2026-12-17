import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { parseDocsFile, type DocsFile } from "@/lib/docs/markdown";
import type { DocsPage } from "@/lib/docs/site-map";

/** Where the page files live: `content/docs` in the frontend. */
export const DOCS_CONTENT_DIR = path.join(process.cwd(), "content", "docs");

export function docsFilePath(page: DocsPage): string {
  const name = page.slug.length ? page.slug.join("/") : "index";
  return path.join(DOCS_CONTENT_DIR, `${name}.md`);
}

/** Reads a page's file once per request (generateMetadata and the page share it). */
export const readDocsPage = cache(
  async (page: DocsPage): Promise<DocsFile> =>
    parseDocsFile(await readFile(docsFilePath(page), "utf8")),
);
