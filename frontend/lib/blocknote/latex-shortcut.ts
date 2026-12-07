import { findInlineMath } from "@/lib/latex-dollars";

/**
 * Typing a whole block as `$$expression$$` turns it into a LaTeX block.
 * Single `$...$` pairs are NOT a trigger so prices like "$5 and $10" stay text.
 * The slash menu's "LaTeX" item is the primary way to insert LaTeX.
 */
export function parseLatexShortcut(plainText: string): string | null {
  const match = plainText.trim().match(/^\$\$([^$]+)\$\$$/);
  const content = match?.[1].trim();
  return content ? content : null;
}

type TextItem = {
  type: string;
  text?: string;
  styles?: Record<string, unknown>;
};

/**
 * Gives the first typed `$...$` formula the inlineLatex style, by the
 * published-lesson rules, so "$5 and $10" stays text. Null when none.
 * In the block being typed, a formula at its very end waits for the next key.
 */
export function applyInlineMathStyle<T extends TextItem>(
  content: T[],
  isCursorBlock: boolean,
): T[] | null {
  for (let i = 0; i < content.length; i++) {
    const item = content[i];
    const styles = item.styles ?? {};
    if (item.type !== "text" || !item.text) continue;
    if (styles.inlineLatex || styles.code) continue;
    const allowAtEnd = !isCursorBlock || i < content.length - 1;
    const found = findInlineMath(item.text, { allowAtEnd });
    if (!found) continue;
    const piece = (text: string, extra = {}) => ({
      ...item,
      text,
      styles: { ...styles, ...extra },
    });
    const replacement = [
      piece(item.text.slice(0, found.start)),
      piece(found.latex, { inlineLatex: true }),
      piece(item.text.slice(found.end)),
    ].filter((p) => p.text);
    return [...content.slice(0, i), ...replacement, ...content.slice(i + 1)];
  }
  return null;
}
