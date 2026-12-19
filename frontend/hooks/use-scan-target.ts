"use client";

import { useEffect } from "react";
import {
  SCAN_TARGET_LESSON,
  SCAN_TARGET_TITLE,
} from "@/lib/overview-scan/view";

// A scan flag's Go to lesson (ODY-913) adds ?block=<id>&words=… . Exact text is
// highlighted, else the block is marked until a click or key press. The DOM is
// never changed: CSS Custom Highlights and Web Animations only (ODY-1055).

export const SCAN_HIGHLIGHT = "scan-flag";
const POLL_MS = 50;
// The editor mounts after the lock check, which can take a few seconds
const GIVE_UP_MS = 8000;

const reducedMotion = () =>
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const canHighlight = () =>
  typeof CSS !== "undefined" &&
  "highlights" in CSS &&
  typeof Highlight !== "undefined";

// BlockNote: .bn-block-outer > .bn-block (the blockContainer, with data-id) >
// .bn-block-content, then a .bn-block-group of children. Blocks are siblings
// at the outer level.
const CONTAINER = '[data-node-type="blockContainer"]';
const contentOf = (container: Element | null) =>
  container?.querySelector<HTMLElement>(":scope > .bn-block-content") ?? null;
const OUTER = '[data-node-type="blockOuter"]';

/**
 * The flagged block: a BlockNote block, a Classic block or the lesson's name.
 * A list's flag names its first item, so the items after it come too.
 */
export function targetElements(id: string): HTMLElement[] {
  if (id === SCAN_TARGET_LESSON) {
    const roots = [
      ...document.querySelectorAll<HTMLElement>(
        `${CONTAINER} > .bn-block-content, [data-block-id]`,
      ),
    ];
    return roots.filter((el) => !roots.some((o) => o !== el && o.contains(el)));
  }
  if (id === SCAN_TARGET_TITLE) {
    const title = document.querySelector<HTMLElement>("[data-lesson-title]");
    return title ? [title] : [];
  }
  const sel = CSS.escape(id);
  const editor = document.querySelector<HTMLElement>(
    `${CONTAINER}[data-id="${sel}"]`,
  );
  if (!editor) {
    const classic = document.querySelector<HTMLElement>(
      `[data-block-id="${sel}"]`,
    );
    return classic ? [classic] : [];
  }
  const first = contentOf(editor) ?? editor;
  const type = first.getAttribute("data-content-type") ?? "";
  if (!type.endsWith("ListItem")) return [first];
  const items = [first];
  const itemAfter = (outer: Element | null) =>
    contentOf(
      outer?.nextElementSibling?.querySelector(`:scope > ${CONTAINER}`) ?? null,
    );
  for (
    let outer = editor.closest(OUTER), next = itemAfter(outer);
    next?.getAttribute("data-content-type") === type;
    outer = outer!.nextElementSibling, next = itemAfter(outer)
  )
    items.push(next!);
  return items;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ALNUM = /[A-Za-z0-9]/;

/** One word's pattern: whitespace is flexible, and a letter or digit edge must be a whole word. */
function wordPattern(word: string): string {
  const body = escapeRe(word).replace(/\s+/g, "\\s+");
  // The scan's word boundaries (lib/overview-scan/text.ts `words`)
  const before = ALNUM.test(word[0]) ? "(?<![A-Za-z0-9]|[A-Za-z0-9]['’-])" : "";
  const after = ALNUM.test(word.at(-1)!)
    ? "(?![A-Za-z0-9]|['’-][A-Za-z0-9])"
    : "";
  return `${before}${body}${after}`;
}

/** A Range over every case-sensitive match of `words` in `roots`, across inline tags. */
export function wordRanges(
  roots: readonly Node[],
  words: readonly string[],
): Range[] {
  const list = words
    .filter((w) => w.trim())
    .sort((a, b) => b.length - a.length);
  if (!list.length) return [];
  const pattern = new RegExp(list.map(wordPattern).join("|"), "g");
  const ranges: Range[] = [];
  for (const root of roots) {
    const nodes: { node: Node; start: number }[] = [];
    let text = "";
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      nodes.push({ node, start: text.length });
      text += node.textContent ?? "";
    }
    // The node holding offset `at`, and the offset inside it
    const locate = (at: number) => {
      let i = nodes.length - 1;
      while (i > 0 && nodes[i].start > at) i--;
      return { node: nodes[i].node, offset: at - nodes[i].start };
    };
    for (const m of text.matchAll(pattern)) {
      if (!m[0]) continue;
      const from = locate(m.index!);
      const to = locate(m.index! + m[0].length - 1);
      const range = document.createRange();
      range.setStart(from.node, from.offset);
      range.setEnd(to.node, to.offset + 1);
      ranges.push(range);
    }
  }
  return ranges;
}

function readTarget(): { block: string; words: string[] } | null {
  const params = new URLSearchParams(window.location.search);
  const block = params.get("block");
  if (!block) return null;
  const words = params.getAll("words").filter(Boolean);
  return { block, words };
}

/**
 * Removed once the target is shown or given up on, not on arrival, so
 * StrictMode's second effect run still finds it. Then a reload or Back
 * doesn't jump again.
 */
function clearTarget() {
  const url = new URL(window.location.href);
  url.searchParams.delete("block");
  url.searchParams.delete("words");
  // Next syncs its router with a null-state replaceState (its documented form)
  window.history.replaceState(null, "", url);
}

/** Scrolls to the scan flag's block on arrival and highlights its words. */
export function useScanTarget() {
  useEffect(() => {
    const target = readTarget();
    if (!target) return;
    let observer: MutationObserver | undefined;
    const started = Date.now();

    let animations: Animation[] = [];
    const stopMark = () => {
      animations.forEach((a) => a.cancel());
      animations = [];
      document.removeEventListener("pointerdown", stopMark, true);
      document.removeEventListener("keydown", stopMark, true);
    };
    // Held until the first click or key press: a block with no text can't hold a highlight
    const markBlocks = (els: HTMLElement[]) => {
      animations = els.flatMap((el) => {
        const a = el.animate?.(
          [
            {
              backgroundColor: "transparent",
              boxShadow: "inset 0 0 0 2px transparent",
            },
            {
              backgroundColor: "rgba(251, 191, 36, 0.2)",
              boxShadow: "inset 0 0 0 2px rgba(217, 119, 6, 0.7)",
            },
          ],
          {
            duration: reducedMotion() ? 0 : 300,
            easing: "ease-out",
            fill: "forwards",
          },
        );
        return a ? [a] : [];
      });
      document.addEventListener("pointerdown", stopMark, true);
      document.addEventListener("keydown", stopMark, true);
    };
    const scrollTo = (el: Element | null | undefined) =>
      el?.scrollIntoView({
        block: "center",
        behavior: reducedMotion() ? "auto" : "smooth",
      });

    const show = (els: HTMLElement[]) => {
      const first =
        target.words.length && canHighlight()
          ? wordRanges(els, target.words)
          : [];
      if (first.length) {
        scrollTo(first[0].startContainer.parentElement);
        // Repainted as the author types, so a fixed word loses its highlight
        const paint = () => {
          const ranges = wordRanges(els, target.words);
          if (ranges.length)
            CSS.highlights.set(SCAN_HIGHLIGHT, new Highlight(...ranges));
          else CSS.highlights.delete(SCAN_HIGHLIGHT);
        };
        paint();
        observer = new MutationObserver(paint);
        els.forEach((el) =>
          observer!.observe(el, {
            subtree: true,
            childList: true,
            characterData: true,
          }),
        );
        return;
      }
      const marked =
        target.block === SCAN_TARGET_LESSON
          ? targetElements(SCAN_TARGET_TITLE)
          : els;
      if (!marked.length) return;
      scrollTo(marked[0]);
      markBlocks(marked);
    };

    const attempt = () => {
      const els = targetElements(target.block);
      if (els.length) show(els);
      const done = els.length > 0 || Date.now() - started >= GIVE_UP_MS;
      if (done) clearTarget();
      return done;
    };
    const poll = attempt()
      ? undefined
      : setInterval(() => {
          if (attempt()) clearInterval(poll);
        }, POLL_MS);

    return () => {
      clearInterval(poll);
      observer?.disconnect();
      stopMark();
      if (canHighlight()) CSS.highlights.delete(SCAN_HIGHLIGHT);
    };
  }, []);
}
