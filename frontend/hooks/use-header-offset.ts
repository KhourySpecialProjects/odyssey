"use client";

import { useLayoutEffect, useState } from "react";

// 64px bar + 1px border. Used until the real header is measured (SSR).
const DEFAULT_HEADER_HEIGHT = 65;
const HEADER_SELECTOR = "[data-site-header]";
// The layout's sticky wrapper: the header and the banners stuck with it.
const STACK_SELECTOR = "[data-site-header-stack]";
// Tailwind's `max-md` (md = 768px). The header only slides away below it.
const BELOW_MD_QUERY = "(max-width: 767.98px)";

export interface HeaderOffset {
  /**
   * Height of the sticky stack the header lives in: the header plus the
   * banners stuck with it (the environment banner above it off production,
   * the access-request banner below it).
   */
  height: number;
  /** Where that stack's bottom edge sits: less the header while it is slid away. */
  top: number;
}

/**
 * Tracks the sticky site header so fixed elements can sit directly under it
 * and the banners stuck with it (`data-site-header-stack` in the root layout).
 * Re-measures on resize (ResizeObserver) and follows the header's
 * `data-hidden` attribute. The header sets `data-hidden` at every width on
 * lesson pages but only slides away below md (`max-md:-translate-y-full`), so
 * `top` drops by the header's height only when it is hidden AND the viewport
 * is below md. The banners stay put.
 */
export function useHeaderOffset(): HeaderOffset {
  const [height, setHeight] = useState(DEFAULT_HEADER_HEIGHT);
  const [headerHeight, setHeaderHeight] = useState(DEFAULT_HEADER_HEIGHT);
  const [hidden, setHidden] = useState(false);
  const [belowMd, setBelowMd] = useState(false);

  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);
    if (!header) return;

    const stack = header.closest<HTMLElement>(STACK_SELECTOR) ?? header;
    const measure = () => {
      setHeight(stack.getBoundingClientRect().height);
      setHeaderHeight(header.getBoundingClientRect().height);
    };
    const syncHidden = () => setHidden(header.hasAttribute("data-hidden"));
    measure();
    syncHidden();

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(header);
    if (stack !== header) resizeObserver.observe(stack);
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

  return { height, top: hidden && belowMd ? height - headerHeight : height };
}
