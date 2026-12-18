/** Pure helpers for the docs pages' Markdown (no file access, so tests run anywhere). */

export type DocsFile = { description: string; body: string };

/**
 * Splits a page file into its front matter and body. The front matter holds
 * one field, `description`, written as a JSON string: the page's lede.
 */
export function parseDocsFile(text: string): DocsFile {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return { description: "", body: text.trim() };
  const field = match[1].match(/^description:\s*(.+)$/m);
  return {
    description: field ? (JSON.parse(field[1]) as string) : "",
    body: text.slice(match[0].length).trim(),
  };
}

/** "Fill in the **Overview**" → "fill-in-the-overview". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

/** Inline Markdown as plain words: drops emphasis, code ticks and link targets. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/&lt;/g, "<")
    .trim();
}

export type DocsHeading = { id: string; text: string };

/** The page's H2s, outside code blocks, for "On this page". */
export function docsHeadings(body: string): DocsHeading[] {
  const headings: DocsHeading[] = [];
  let fence = false;
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) fence = !fence;
    if (fence || !line.startsWith("## ")) continue;
    const text = plainText(line.slice(3));
    headings.push({ id: slugify(text), text });
  }
  return headings;
}

/**
 * Separates the closing "Next steps" section, which shows as a plain list,
 * from the rest, where link lists show as cards.
 */
export function splitNextSteps(body: string): {
  main: string;
  nextSteps?: string;
} {
  const marker = "\n## Next steps\n";
  const at = `\n${body}`.lastIndexOf(marker);
  if (at === -1) return { main: body };
  const main = `\n${body}`.slice(0, at).trim();
  const nextSteps = `\n${body}`.slice(at + marker.length).trim();
  return nextSteps ? { main, nextSteps } : { main };
}
