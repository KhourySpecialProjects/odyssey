/** Shared by Show in lesson (review) and lesson notes: scroll and flash marks. */

export const prefersReducedMotion = () =>
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Scroll to the middle of the view; no smooth scroll under reduced motion */
export const scrollToCenter = (el: Element) =>
  el.scrollIntoView({
    block: "center",
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });

let flashing: {
  timer?: ReturnType<typeof setTimeout>;
  spans: HTMLElement[];
  className: string;
} = {
  spans: [],
  className: "",
};

/** Flash `className` on the spans for `ms`; a repeat restarts it. Skipped under reduced motion. */
export function flashMarks(
  spans: HTMLElement[],
  className: string,
  ms: number,
) {
  if (prefersReducedMotion() || spans.length === 0) return;
  clearTimeout(flashing.timer);
  flashing.spans.forEach((s) => s.classList.remove(flashing.className));
  void spans[0].offsetWidth;
  spans.forEach((s) => s.classList.add(className));
  flashing = {
    spans,
    className,
    timer: setTimeout(
      () => spans.forEach((s) => s.classList.remove(className)),
      ms,
    ),
  };
}
