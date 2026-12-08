"use client";

import { useLayoutEffect, useState } from "react";

// 64px bar + 1px border. Used until the real header is measured (SSR).
const DEFAULT_HEADER_HEIGHT = 65;
const HEADER_SELECTOR = "[data-site-header]";
// Tailwind's `max-md` (md = 768px). The header only slides away below it.
const BELOW_MD_QUERY = "(max-width: 767.98px)";

export interface HeaderOffset {
  /** Measured height of the site header. */
  height: number;
  /** Where the header's bottom edge sits: 0 while it is slid away, else `height`. */
  top: number;
}

/**
 * Tracks the sticky site header so fixed elements can sit directly under it.
 * Re-measures on resize (ResizeObserver) and follows the header's
 * `data-hidden` attribute. The header sets `data-hidden` at every width on
 * lesson pages but only slides away below md (`max-md:-translate-y-full`), so
 * `top` drops to 0 only when it is hidden AND the viewport is below md.
 */
export function useHeaderOffset(): HeaderOffset {
  const [height, setHeight] = useState(DEFAULT_HEADER_HEIGHT);
  const [hidden, setHidden] = useState(false);
  const [belowMd, setBelowMd] = useState(false);

  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);
    if (!header) return;

    const measure = () => setHeight(header.getBoundingClientRect().height);
    const syncHidden = () => setHidden(header.hasAttribute("data-hidden"));
    measure();
    syncHidden();

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(header);
    const mutationObserver = new MutationObserver(syncHidden);
    mutationObserver.observe(header, {
      attributes: true,
      attributeFilter: ["data-hidden"],
    });

    const mediaQuery = window.matchMedia(BELOW_MD_QUERY);
    const syncBelowMd = () => setBelowMd(mediaQuery.matches);
    syncBelowMd();
    mediaQuery.addEventListener("change", syncBelowMd);

    return () => {
      mediaQuery.removeEventListener("change", syncBelowMd);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  return { height, top: hidden && belowMd ? 0 : height };
}
