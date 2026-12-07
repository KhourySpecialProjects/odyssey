import DOMPurify from "isomorphic-dompurify";

/**
 * Emblem contract (the SVG an emblem generator must produce): one simple line
 * icon, like a UI icon set, drawn on the baby-blue medal face of the badge.
 * - a square `viewBox="0 0 100 100"` with a transparent background (the face
 *   shows through), the glyph centred within about 10-90 on both axes;
 * - dark blue `#204F66` outline strokes about 3-4 wide, with round caps and joins;
 * - optionally one soft `#204F66` fill at about 16% opacity, and no other fills;
 * - no scene, no background, no gradients or shadows, and no words, letters or numbers;
 * - presentation attributes only (`fill`, `stroke`, ...), no `style` attribute or `filter`;
 * - no `<style>`, filters, `<use>`, `<image>`, `<a>` or links of any kind;
 * - at most 12 KB (the size ODY-987 stores for emblemSvg); aim under 2 KB.
 *
 * The prompt-ready style guide lives in ./emblem-style.ts.
 *
 * Emblems are untrusted model output. They are sanitized here and rendered only
 * as `<img src="data:image/svg+xml;...">`, which runs no scripts. An `<img>` also
 * never loads outside references (for example `fill="url(https://...)"`), so
 * those are harmless even where the sanitizer leaves them in.
 */
export const EMBLEM_MAX_BYTES = 12 * 1024;

const SVG_NS = "http://www.w3.org/2000/svg";

// Node types, by number: the server has no global `Node`
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

/** Its size in UTF-8 bytes: `length` counts UTF-16 units, so 界 is 1, not 3 */
const utf8Bytes = (text: string) => new TextEncoder().encode(text).length;

/**
 * Sanitize an emblem SVG. Returns the clean `<svg>…</svg>` string, or null
 * when the input is over 12 KB in UTF-8, or isn't a single real SVG once
 * sanitized.
 */
export function sanitizeEmblem(svg?: string): string | null {
  if (!svg?.trim() || utf8Bytes(svg) > EMBLEM_MAX_BYTES) return null;
  const fragment = DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true },
    FORBID_TAGS: ["image", "use", "a", "style", "foreignObject"],
    FORBID_ATTR: ["style", "href", "xlink:href", "filter"],
    RETURN_DOM_FRAGMENT: true,
  });
  // One <svg> and nothing beside it but ASCII whitespace (not even &nbsp;)
  const nodes = Array.from(fragment.childNodes).filter(
    (n) =>
      n.nodeType !== TEXT_NODE || !/^[ \t\n\f\r]*$/.test(n.nodeValue ?? ""),
  );
  const root = nodes.length === 1 ? (nodes[0] as Element) : null;
  if (root?.nodeType !== ELEMENT_NODE || root.localName !== "svg") return null;
  // An <img> reads it as XML, where only this namespace makes it an SVG
  root.setAttribute("xmlns", SVG_NS);
  return root.outerHTML;
}

/** Sanitize an emblem and encode it as an SVG data URL, or null when unusable. */
export function emblemToDataUrl(svg?: string): string | null {
  const clean = sanitizeEmblem(svg);
  if (!clean) return null;
  try {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`;
  } catch {
    // A lone surrogate makes encodeURIComponent throw.
    return null;
  }
}
