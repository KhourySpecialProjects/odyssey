"use client";

import { useLayoutEffect, useState } from "react";

// 64px bar + 1px border. Used until the real header is measured (SSR).
const DEFAULT_HEADER_HEIGHT = 65;
const HEADER_SELECTOR = "[data-site-header]";

export interface HeaderOffset {
  /** Measured height of the site header. */
  height: number;
  /** Where the header's bottom edge sits: 0 while it is slid away, else `height`. */
  top: number;
}

/**
 * Tracks the sticky site header so fixed elements can sit directly under it.
 * Re-measures on resize (ResizeObserver) and follows the header's
 * `data-hidden` attribute, which phones set while it slides away on scroll.
 */
export function useHeaderOffset(): HeaderOffset {
  const [height, setHeight] = useState(DEFAULT_HEADER_HEIGHT);
  const [hidden, setHidden] = useState(false);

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

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  return { height, top: hidden ? 0 : height };
}
