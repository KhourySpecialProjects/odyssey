export const INFO_CALLOUT = "bg-info-soft border-info-border text-fg";

// Stored callouts hold the old purple Information class or the sky-50 default,
// which relied on dark-mode overrides that are gone. Show both with the info token.
export function calloutColor(color?: string | null) {
  return color === "bg-purple-300" || color?.startsWith("bg-sky-50")
    ? INFO_CALLOUT
    : color;
}
