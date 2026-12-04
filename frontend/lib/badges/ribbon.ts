/** The longest ribbon title that fits two lines at every badge size (measured 2026-12-03). */
export const RIBBON_MAX_CHARS = 40;

export const cleanName = (name: string) => name.replace(/\s+/g, " ").trim();

/** True when the droplet's name won't fit the ribbon, so Claude writes a short title. */
export const needsShortTitle = (name: string) =>
  cleanName(name).length > RIBBON_MAX_CHARS;

/**
 * The ribbon title: the name when it fits, else Claude's short title. Without
 * one (a rare failure) the name is cut at a word, with no ellipsis.
 */
export function ribbonTitle(name: string, short: string | null = null): string {
  const title = cleanName(name) || "Badge";
  if (title.length <= RIBBON_MAX_CHARS) return title;
  if (short) return short;
  const cut = title.slice(0, RIBBON_MAX_CHARS + 1).lastIndexOf(" ");
  const kept = cut > 0 ? title.slice(0, cut) : title.slice(0, RIBBON_MAX_CHARS);
  // Never leave half of an emoji (a lone high surrogate) at the end
  return kept.replace(/[\uD800-\uDBFF]$/, "").trim();
}

/** Lowercased words, keeping a trailing + or # so C++ and C# stay different. */
const words = (text: string) =>
  [...text.toLowerCase().matchAll(/([\p{L}\p{N}]+)([+#]*)/gu)].map(
    ([, base, mark]) => ({ base, mark }),
  );

/** True when `short` fits and each of its words starts a word of `name`, so it still shortens that name. */
export function isShortTitleFor(short: string, name: string): boolean {
  const named = words(name);
  const kept = words(short);
  return (
    short.trim().length <= RIBBON_MAX_CHARS &&
    kept.length > 0 &&
    kept.every((w) =>
      named.some((n) => n.mark === w.mark && n.base.startsWith(w.base)),
    )
  );
}

/**
 * A badge's ribbon, from the droplet's current name so renames carry over. The
 * stored short title is used only while it still shortens that name.
 */
export function badgeTitle(name: string, stored: string | null = null): string {
  const short = stored?.trim() || null;
  return ribbonTitle(
    name,
    short && isShortTitleFor(short, name) ? short : null,
  );
}
