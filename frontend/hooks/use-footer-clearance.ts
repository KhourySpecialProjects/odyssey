import { useEffect } from "react";

/** Lifts a fixed panel's bottom edge to the site footer's top as it scrolls into view. */
export function useFooterClearance(
  panel: HTMLElement | null,
  enabled: boolean,
) {
  useEffect(() => {
    if (!panel) return;
    if (!enabled) {
      panel.style.bottom = "";
      return;
    }
    const update = () => {
      const footer = document.getElementById("site-footer");
      if (!footer) return;
      const bottom = Math.max(
        0,
        window.innerHeight - footer.getBoundingClientRect().top,
      );
      panel.style.bottom = `${bottom}px`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // Content can grow without a scroll, e.g. images loading
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer.disconnect();
      panel.style.bottom = "";
    };
  }, [panel, enabled]);
}
