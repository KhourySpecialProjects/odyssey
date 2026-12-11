// Full literal strings, and in lib/ because Tailwind only scans its content
// globs (not stores/). Both panels are 380px.
/** The panel's id, so the column's buttons can name it in aria-controls. */
export const LESSON_PANEL_ID = "lesson-side-panel";

export const LESSON_PANEL = {
  width: "w-[380px] min-w-[380px]",
  // Full screen below sm; from sm up, between the header and the footer (bottom is set by useFooterClearance)
  sheet:
    "fixed inset-0 z-[60] w-full sm:inset-auto sm:top-[107px] sm:right-0 sm:bottom-0 sm:z-40 sm:w-[380px] sm:min-w-[380px]",
  // Below sm the panel is a modal over the lesson, so the text isn't padded
  contentPad: "sm:pr-[444px]",
  // 12px left of the panel; the 40px column then sits 12px before the text
  toggleRight: "sm:right-[392px]",
} as const;
