/**
 * Finds `$...$` and `$$...$$` math in lesson paragraph HTML.
 *
 * Inline math follows Pandoc's tex_math_dollars rule so prices stay text:
 * the opening `$` must be followed by a non-space, the closing `$` must be
 * preceded by a non-space and must not be followed by a digit, and `\$` is a
 * literal dollar sign. Inline math never spans an HTML tag or a newline.
 */
const MATH_PATTERN = new RegExp(
  [
    // \$ -> literal dollar
    String.raw`\\\$`,
    // $$display$$
    String.raw`\$\$(.*?)\$\$`,
    // $inline$; a `<` is allowed unless it starts a tag such as <strong>
    String.raw`(?<!\\)\$(?![\s$])((?:\\.|<(?!\/?[A-Za-z][^<>]*>)|[^$\\\n<])+?)(?<![\s\\])\$(?!\d)`,
    // A stray $$ is one token, so `$$x$` never yields inline `$x$`
    String.raw`\$\$`,
  ].join("|"),
  "g",
);

export function replaceDollarMath(
  html: string,
  render: {
    display: (latex: string) => string;
    inline: (latex: string) => string;
  },
): string {
  return html.replace(
    MATH_PATTERN,
    (match, display: string | undefined, inline: string | undefined) => {
      if (match === "\\$") return "$";
      // A formula that fails to render (e.g. KaTeX RangeError) stays as typed
      try {
        if (display !== undefined) return render.display(display);
        if (inline !== undefined)
          return render.inline(inline.replace(/\\\$/g, "$"));
      } catch (error) {
        console.error("Failed to render LaTeX:", error);
      }
      return match;
    },
  );
}

/**
 * First inline `$...$` formula in plain text, by the same rules as
 * replaceDollarMath. With `allowAtEnd: false`, a formula that ends the text is
 * skipped, since the next typed character may be a digit ("$5-$10").
 */
export function findInlineMath(
  text: string,
  { allowAtEnd = true }: { allowAtEnd?: boolean } = {},
): { start: number; end: number; latex: string } | null {
  for (const match of text.matchAll(MATH_PATTERN)) {
    const latex = match[2];
    if (latex === undefined) continue;
    const end = match.index + match[0].length;
    if (!allowAtEnd && end === text.length) continue;
    return { start: match.index, end, latex };
  }
  return null;
}
