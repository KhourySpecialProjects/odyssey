"use client";

import { useEffect, useState } from "react";

/** Never hide while the page is this close to the top (about the bar's height). */
const TOP_ZONE = 64;
/** Ignore scroll jitter smaller than this. */
const MIN_DELTA = 8;

/**
 * True while the page scrolls down, false once it scrolls up or nears the top
 * (ODY-1001: the lesson page's top bar on phones). Always false when disabled.
 */
export function useHideOnScroll(enabled: boolean): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= TOP_ZONE) {
        setHidden(false);
      } else if (Math.abs(y - lastY) >= MIN_DELTA) {
        setHidden(y > lastY);
      } else {
        return;
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      setHidden(false);
    };
  }, [enabled]);

  return enabled && hidden;
}
