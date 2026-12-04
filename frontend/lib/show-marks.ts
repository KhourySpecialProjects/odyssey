/** Shared by Show in lesson (review) and lesson notes: scroll and flash marks. */
import { HIGHLIGHT_CLASS } from "@/lib/highlight-regions";

export const prefersReducedMotion = () =>
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Scroll to the middle of the view; no smooth scroll under reduced motion */
export const scrollToCenter = (el: Element) =>
  el.scrollIntoView({
    block: "center",
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });

// One running flash per class, so a lesson flash never cancels a Review flash
const flashing = new Map<
  string,
  { timer: ReturnType<typeof setTimeout>; spans: HTMLElement[] }
>();

/** Flash `className` on the spans for `ms`; a repeat restarts it. Skipped under reduced motion. */
export function flashMarks(
  spans: HTMLElement[],
  className: string,
  ms: number,
) {
  if (prefersReducedMotion() || spans.length === 0) return;
  const running = flashing.get(className);
  if (running) {
    clearTimeout(running.timer);
    running.spans.forEach((s) => s.classList.remove(className));
  }
  void spans[0].offsetWidth;
  spans.forEach((s) => s.classList.add(className));
  flashing.set(className, {
    spans,
    timer: setTimeout(() => {
      spans.forEach((s) => s.classList.remove(className));
      flashing.delete(className);
    }, ms),
  });
}

/**
 * Scrolls a note's highlight to the centre and flashes it; a code-block piece
 * centres its block. "missing" when no piece is on the page.
 */
export function showHighlight(
  root: ParentNode,
  highlightId: number,
): "shown" | "missing" {
  const pieces = Array.from(
    root.querySelectorAll<HTMLElement>(
      `.${HIGHLIGHT_CLASS}[data-highlight-id="${highlightId}"]`,
    ),
  );
  if (pieces.length === 0) return "missing";
  const inCode = pieces[0].closest(".cm-content");
  scrollToCenter(
    (inCode && pieces[0].closest("[data-lesson-block]")) || pieces[0],
  );
  flashMarks(pieces, "lesson-mark--flash", 600);
  return "shown";
}
