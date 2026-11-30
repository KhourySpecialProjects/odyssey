// Saved Information callouts hold the old purple class; show them with the info token.
const LEGACY_INFO = ["bg", "purple", "300"].join("-");
export function calloutColor(color?: string | null) {
  return color === LEGACY_INFO
    ? "bg-info-soft border-info-border text-fg"
    : color;
}
