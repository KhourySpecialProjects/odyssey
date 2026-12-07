"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { EditorView } from "@codemirror/view";
import { Highlight, HighlightColor, HighlightContext } from "@/types";
import {
  highlightContext,
  type PlacedHighlight,
} from "@/lib/highlight-placement";
import {
  HIGHLIGHT_CLASS,
  REGION_ATTR,
  type SavedHighlight,
  byDrawOrder,
  codeEditorReader,
  codeMarks,
  drawHighlights,
  isSaved,
  regionIds,
  regionProps,
  regionReader,
  setRegionReader,
  trimmed,
} from "@/lib/highlight-regions";
import { cn } from "@/lib/utils";
import { HIGHLIGHT_COLORS, displayColor } from "@/lib/highlight-colors";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";
import { useNoteLinkStore } from "@/stores/note-link-store";
import { SelectionToolbar } from "./selection-toolbar";
import {
  anchorIn,
  MULTI_CLICK_DELAY_MS,
  SELECT_KEYS,
  SELECTION_DELAY_MS,
  isEditable,
  useSelectionChange,
  useSelectionEnd,
  type PopoverAnchor,
} from "@/lib/selection";

/** A highlight the reader just made, before it's saved */
export type HighlightDraft = Pick<
  Highlight,
  "text" | "position" | "color" | "blockId"
> & { context?: HighlightContext };

/**
 * Saved highlights a new one overlaps: `baseId` is extended to cover the
 * draft, and the highlights in `removeIds` are deleted.
 */
export interface HighlightMerge {
  baseId: number;
  removeIds: number[];
}

/** One highlight to save, merged into any saved ones it overlaps */
export interface HighlightRequest {
  draft: HighlightDraft;
  merge?: HighlightMerge;
}

interface HighlightLayerProps {
  /** Placed where they are in the lesson now (lib/highlight-placement) */
  highlights: PlacedHighlight[];
  canHighlight: boolean;
  /**
   * Saves highlights: one per block a selection covers. Resolves to each
   * once saved, or null where that failed.
   */
  onHighlight: (
    requests: HighlightRequest[],
    options?: { withNote?: boolean; silent?: boolean },
  ) => Promise<(Highlight | null)[]>;
  onRecolorHighlight: (highlightIds: number[], color: HighlightColor) => void;
  onDeleteHighlight: (highlightIds: number[]) => void;
  onNote: (notePos: number, highlight: Highlight) => void;
  /** Set where Mentor is on: asks it to explain the text (ODY-889) */
  onExplain?: (text: string) => void;
  /**
   * Set while the reader is moving a highlight whose text was deleted: the
   * toolbar then offers to move it onto the selected text instead
   */
  onMoveHighlight?: (target: HighlightDraft) => void;
  className?: string;
  children: React.ReactNode;
}

/** The part of a selection in one region */
interface Segment {
  region: HTMLElement;
  start: number;
  end: number;
  text: string;
}

/** What the toolbar acts on: new text, or saved highlights */
type ToolbarTarget =
  | { kind: "selection"; segments: Segment[] }
  | { kind: "highlight"; highlightIds: number[] };

interface ToolbarState {
  target: ToolbarTarget;
  /** The block it's shown in (see homeOf) */
  home: HTMLElement;
  anchor: PopoverAnchor;
  /** Where a note made from here goes, in px from the top of the block */
  notePos: number;
  /** The highlight piece clicked to open it: with no selection, it follows this */
  piece?: HTMLElement;
  /** Set for the toolbar shown after auto-highlighting: Remove reads "Undo highlight" */
  undo?: boolean;
}

/** The toolbar for a saved highlight, shown at `piece`, one of its drawn pieces */
function highlightToolbar(
  piece: HTMLElement,
  region: HTMLElement,
  home: HTMLElement,
  highlightId: number,
): ToolbarState {
  const firstPiece = region.querySelector(
    `.${HIGHLIGHT_CLASS}[data-highlight-id="${highlightId}"]`,
  );
  return {
    target: { kind: "highlight", highlightIds: [highlightId] },
    home,
    anchor: anchorIn(home, piece.getBoundingClientRect()),
    notePos:
      (firstPiece ?? piece).getBoundingClientRect().top -
      region.getBoundingClientRect().top,
    piece,
  };
}

/** The id of the highlight a hover event is on, if any */
const pieceId = (target: EventTarget | null) => {
  const piece =
    target instanceof Element
      ? target.closest<HTMLElement>(`.${HIGHLIGHT_CLASS}`)
      : null;
  return piece ? Number(piece.dataset.highlightId) : undefined;
};

/** Hovering a highlight a note links to lights that note's card */
const lightNote = (e: React.MouseEvent, entering: boolean) => {
  const id = pieceId(e.target);
  if (id === undefined || id === pieceId(e.relatedTarget)) return;
  const { linkedIds, lit, setLit } = useNoteLinkStore.getState();
  if (entering) {
    if (linkedIds.has(id)) setLit({ highlightId: id, from: "text" });
  } else if (lit?.from === "text" && lit.highlightId === id) setLit(null);
};

const HighlightsContext = createContext<PlacedHighlight[]>([]);

/**
 * The highlights for a region showing these block ids, and a key that
 * changes only when one of them does
 */
export function useRegionHighlights(ids: number[]) {
  const highlights = useContext(HighlightsContext).filter((h) =>
    ids.includes(h.blockId),
  );
  const key = highlights
    .map(
      (h) =>
        `${h.id}:${h.position?.start}-${h.position?.end}:${h.color}` +
        (h.edited ? ":edited" : ""),
    )
    .join(",");
  return { highlights, key };
}

/**
 * The block a region is in: the layer's child holding it. Each block's
 * outermost element is positioned, and the toolbar is shown at its end.
 */
const homeOf = (root: HTMLElement, region: HTMLElement) =>
  Array.from(root.children).find(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.contains(region),
  );

/** The part of `range` inside `region` */
function partIn(region: HTMLElement, range: Range): Range {
  const part = new Range();
  part.selectNodeContents(region);
  if (region.contains(range.startContainer)) {
    part.setStart(range.startContainer, range.startOffset);
  }
  if (region.contains(range.endContainer)) {
    part.setEnd(range.endContainer, range.endOffset);
  }
  return part;
}

/** Where a selection falls in each region it covers, in order */
function segmentsOf(root: HTMLElement, range: Range): Segment[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`[${REGION_ATTR}]`))
    .filter((region) => range.intersectsNode(region))
    .flatMap((region) => {
      const reader = regionReader(region);
      const text = reader.text();
      const start = region.contains(range.startContainer)
        ? reader.offsetOf(range.startContainer, range.startOffset)
        : 0;
      const end = region.contains(range.endContainer)
        ? reader.offsetOf(range.endContainer, range.endOffset)
        : text.length;
      return start < end && /\S/.test(text.slice(start, end))
        ? [{ region, start, end, text: reader.slice(start, end) }]
        : [];
    });
}

/**
 * Highlighting for every block inside it: it reads the reader's selection
 * across blocks, shows the toolbar in the block where the selection ends,
 * and opens it on a click on a saved highlight. Each block draws its own
 * highlights into its region (see lib/highlight-regions).
 */
export function HighlightLayer({
  highlights,
  canHighlight,
  onHighlight,
  onRecolorHighlight,
  onDeleteHighlight,
  onNote,
  onExplain,
  onMoveHighlight,
  className,
  children,
}: HighlightLayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedColor = useHighlightModeStore((s) => s.color);
  const setSelectedColor = useHighlightModeStore((s) => s.setColor);
  const active = useHighlightModeStore((s) => s.on) && canHighlight;
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null);
  useEffect(() => {
    void useHighlightModeStore.persist.rehydrate();
  }, []);
  const highlightsRef = useRef(highlights);
  useEffect(() => {
    highlightsRef.current = highlights;
  });

  const highlightsIn = (region: HTMLElement): Highlight[] => {
    const ids = regionIds(region);
    return highlightsRef.current.filter((h) => ids.includes(h.blockId));
  };

  /** The toolbar for the selected range: new text, or a saved highlight it exactly matches */
  const toolbarFor = (
    root: HTMLElement,
    selection: Selection,
    range: Range,
  ): ToolbarState | null => {
    const segments = segmentsOf(root, range);
    const first = segments[0];
    const last = segments[segments.length - 1];
    const home = last && homeOf(root, last.region);
    if (!home) return null;
    // A selection within one block: its text as the reader sees it, with its
    // line breaks
    if (
      first.region.contains(range.startContainer) &&
      first.region.contains(range.endContainer)
    ) {
      let text = selection.toString();
      const latexParent = range.startContainer.parentElement?.closest(
        ".katex-inline, .katex-block",
      );
      if (latexParent) {
        text = decodeURIComponent(
          latexParent.getAttribute("data-latex") || text,
        );
      }
      first.text = text;
    }

    // Exactly saved highlights' text (as drawn): offer to recolour or remove
    // them. Part of one is new text to highlight on top of it. While moving a
    // highlight, any text is somewhere it could go.
    const same = onMoveHighlight
      ? []
      : segments.map(({ region, start, end }) => {
          const text = regionReader(region).text();
          const selected = trimmed(text, start, end);
          return highlightsIn(region)
            .filter(isSaved)
            .sort(byDrawOrder)
            .filter((h) => {
              const drawn = trimmed(text, h.position.start, h.position.end);
              return (
                drawn.start === selected.start && drawn.end === selected.end
              );
            })
            .pop();
        });
    const sameIds = same.flatMap((h) => (h ? [h.id] : []));

    return {
      target:
        sameIds.length === segments.length
          ? { kind: "highlight", highlightIds: sameIds }
          : { kind: "selection", segments },
      home,
      anchor: anchorIn(
        home,
        partIn(last.region, range).getBoundingClientRect(),
      ),
      notePos:
        partIn(first.region, range).getBoundingClientRect().top -
        first.region.getBoundingClientRect().top,
    };
  };

  // The toolbar follows the selection however it was made
  const readSelection = () => {
    const root = rootRef.current;
    const selection = window.getSelection();
    if (!root) return;

    const range =
      selection && selection.rangeCount > 0 && !selection.isCollapsed
        ? selection.getRangeAt(0)
        : null;
    if (!range) {
      // A toolbar opened by clicking a highlight has no selection to begin
      // with, and one in use from the keyboard has already read its own
      const toolbarFocused = !!root
        .querySelector('[role="toolbar"]')
        ?.contains(document.activeElement);
      setToolbar((current) =>
        current?.target.kind === "selection" && !toolbarFocused
          ? null
          : current,
      );
      return;
    }
    setToolbar(toolbarFor(root, selection!, range));
  };

  // With the mode on, pointer and keyboard selections are handled when they
  // finish (below), so the toolbar waits while one is in progress or settling
  const auto = active && !onMoveHighlight;
  // `presses` counts new presses and Shift+select keys: it changes if the
  // reader starts another selection while a save is pending
  const selecting = useRef({
    held: false,
    quietUntil: 0,
    onToolbar: false,
    presses: 0,
    saving: 0,
  });
  useEffect(() => {
    const state = selecting.current;
    return () => void state.presses++;
  }, []);
  useEffect(() => {
    if (!auto) return;
    const state = selecting.current;
    const root = rootRef.current;
    const release = (settle: number) => {
      state.held = false;
      state.quietUntil = Date.now() + settle;
    };
    const down = (e: PointerEvent) => {
      state.presses++;
      // A click on the toolbar is not a selection
      state.onToolbar = !!(e.target as Element).closest?.('[role="toolbar"]');
      if (e.pointerType !== "touch" && e.button === 0 && !state.onToolbar)
        state.held = true;
    };
    const up = (e: PointerEvent) => {
      if (state.held && e.pointerType !== "touch")
        release(MULTI_CLICK_DELAY_MS + SELECTION_DELAY_MS);
    };
    const keyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && SELECT_KEYS.has(e.key) && !isEditable(e.target)) {
        state.held = true;
        state.presses++;
        state.onToolbar = false;
      }
    };
    // No keyup arrives if the window loses focus while Shift is down
    const blur = () => void (state.held = false);
    const keyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift" && state.held) release(SELECTION_DELAY_MS);
    };
    root?.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    document.addEventListener("keydown", keyDown);
    document.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      state.held = false;
      root?.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      document.removeEventListener("keydown", keyDown);
      document.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
  }, [auto]);
  // Touch selections have no end event (the handles send none), so with the
  // mode on the toolbar leads with a Highlight button instead of auto-saving
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    if (!auto) return;
    const track = (e: PointerEvent) => setTouch(e.pointerType === "touch");
    document.addEventListener("pointerdown", track, true);
    return () => document.removeEventListener("pointerdown", track, true);
  }, [auto]);
  useSelectionChange(() => {
    const { held, quietUntil, saving } = selecting.current;
    if (auto && (held || saving > 0 || Date.now() < quietUntil)) return;
    readSelection();
  }, canHighlight);

  // A panel opening beside the lesson narrows it, and the toolbar stays open
  // after Explain (see handleExplain): it follows the selected text, or the
  // highlight clicked to open it
  const followText = () => {
    const selection = window.getSelection();
    const piece = toolbar?.piece;
    if (!piece || (selection && !selection.isCollapsed)) {
      readSelection();
      return;
    }
    const region = piece.closest<HTMLElement>(`[${REGION_ATTR}]`);
    if (!toolbar || !region || !piece.isConnected) return;
    setToolbar(
      highlightToolbar(
        piece,
        region,
        toolbar.home,
        Number(piece.dataset.highlightId),
      ),
    );
  };
  const followTextRef = useRef(followText);
  useEffect(() => {
    followTextRef.current = followText;
  });
  const toolbarOpen = toolbar !== null;
  useEffect(() => {
    const root = rootRef.current;
    if (!toolbarOpen || !root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => followTextRef.current());
    observer.observe(root);
    return () => observer.disconnect();
  }, [toolbarOpen]);

  const closeToolbar = useCallback(() => setToolbar(null), []);

  const finishToolbar = () => {
    setToolbar(null);
    window.getSelection()?.removeAllRanges();
  };

  /**
   * A new highlight over the selected text in one region. Inside saved
   * highlights, it goes on top of them (`inside` is the innermost). Across
   * saved highlights' edges, it's merged with them: the one with a note (or
   * the first) is extended.
   */
  const draftFor = (
    { region, start, end, text }: Segment,
    color: HighlightColor,
  ): HighlightRequest & { inside?: SavedHighlight } => {
    const saved = highlightsIn(region).filter(isSaved);
    const containers = saved
      .filter((h) => h.position.start <= start && end <= h.position.end)
      .sort(byDrawOrder);
    const inside = containers[containers.length - 1];
    const overlapping = saved
      .filter(
        (h) =>
          !containers.includes(h) &&
          h.position.start < end &&
          start < h.position.end,
      )
      .sort(byDrawOrder);
    const drawn = regionReader(region).text();
    if (overlapping.length === 0) {
      return {
        draft: {
          text,
          position: { start, end },
          color,
          blockId: regionIds(region)[0],
          context: highlightContext(drawn, start, end),
        },
        inside,
      };
    }

    const mergedStart = Math.min(start, overlapping[0].position.start);
    const mergedEnd = Math.max(end, ...overlapping.map((h) => h.position.end));
    const base = overlapping.find((h) => h.note) ?? overlapping[0];
    return {
      draft: {
        text: regionReader(region).slice(mergedStart, mergedEnd),
        position: { start: mergedStart, end: mergedEnd },
        color,
        blockId: base.blockId,
        context: highlightContext(drawn, mergedStart, mergedEnd),
      },
      merge: {
        baseId: base.id,
        removeIds: overlapping.filter((h) => h !== base).map((h) => h.id),
      },
      inside,
    };
  };

  const [announcement, setAnnouncement] = useState({ n: 0, text: "" });

  /**
   * Mode on, selection finished: save it in the mode's colour and open the
   * toolbar on it. Anything that would merge, or recolour, opens the normal toolbar.
   */
  const autoHighlight = async (tapped = false) => {
    const root = rootRef.current;
    const selection = window.getSelection();
    if (!root || !selection || selection.rangeCount === 0) return;
    if (selection.isCollapsed) return;
    const next = toolbarFor(root, selection, selection.getRangeAt(0));
    if (next?.target.kind !== "selection") return setToolbar(next);

    let drafts = next.target.segments.map((s) => draftFor(s, selectedColor));
    // A tap on "Highlight" is a clear ask: merge as Apply colour does
    if (tapped) {
      drafts = drafts.filter(
        ({ merge, inside }) => merge || inside?.color !== selectedColor,
      );
      if (drafts.length === 0) return finishToolbar();
    }
    if (
      !tapped &&
      drafts.some(
        ({ merge, inside }) => merge || inside?.color === selectedColor,
      )
    )
      return setToolbar(next);

    const state = selecting.current;
    const pressesBefore = state.presses;
    let saved: Awaited<ReturnType<typeof onHighlight>>;
    state.saving++;
    try {
      saved = await onHighlight(
        drafts.map(({ draft, merge }) => ({ draft, merge })),
        { silent: true },
      );
    } catch {
      return setToolbar(next);
    } finally {
      state.saving--;
    }
    const highlightIds = saved.flatMap((h) =>
      h?.id !== undefined ? [h.id] : [],
    );
    if (highlightIds.length === 0) return setToolbar(next);

    const name =
      HIGHLIGHT_COLORS.find((c) => c.color === selectedColor)?.label ??
      "this colour";
    setAnnouncement(({ n }) => ({ n: n + 1, text: `Highlighted in ${name}` }));
    // The reader already started another selection while it saved: leave it be
    if (state.presses !== pressesBefore) return;
    window.getSelection()?.removeAllRanges();
    setToolbar({
      ...next,
      target: { kind: "highlight", highlightIds },
      undo: true,
    });
  };
  // The saved text was redrawn, so the Undo toolbar is anchored to its drawn piece
  useEffect(() => {
    const root = rootRef.current;
    if (!toolbar?.undo || toolbar.piece || toolbar.target.kind !== "highlight")
      return;
    const { highlightIds } = toolbar.target;
    const id = highlightIds[highlightIds.length - 1];
    const piece = root?.querySelector<HTMLElement>(
      `.${HIGHLIGHT_CLASS}[data-highlight-id="${id}"]`,
    );
    const region = piece?.closest<HTMLElement>(`[${REGION_ATTR}]`);
    if (!root || !piece || !region) return;
    const home = homeOf(root, region) ?? toolbar.home;
    setToolbar({
      ...toolbar,
      home,
      anchor: highlightToolbar(piece, region, home, id).anchor,
      piece,
    });
  }, [toolbar, highlights]);
  useSelectionEnd(
    rootRef,
    ({ altKey }) => {
      if (selecting.current.onToolbar) return;
      if (altKey) readSelection();
      else void autoHighlight();
    },
    auto,
  );

  const handleApplyColor = (color: HighlightColor) => {
    setSelectedColor(color);
    if (!toolbar) return;
    const { target } = toolbar;
    if (target.kind === "highlight") {
      onRecolorHighlight(target.highlightIds, color);
    } else {
      const requests = target.segments
        .map((segment) => draftFor(segment, color))
        // The same colour on top of the highlight around it wouldn't show
        .filter(({ merge, inside }) => merge || inside?.color !== color)
        .map(({ draft, merge }) => ({ draft, merge }));
      if (requests.length > 0) void onHighlight(requests);
    }
    finishToolbar();
  };

  const handleDelete = () => {
    if (toolbar?.target.kind === "highlight") {
      onDeleteHighlight(toolbar.target.highlightIds);
    }
    finishToolbar();
  };

  // The segment where the selection ends, as the toolbar is shown there
  const handleMoveHere = () => {
    if (toolbar?.target.kind === "selection") {
      const { segments } = toolbar.target;
      const { region, start, end, text } = segments[segments.length - 1];
      onMoveHighlight?.({
        text,
        position: { start, end },
        color: selectedColor,
        blockId: regionIds(region)[0],
        context: highlightContext(regionReader(region).text(), start, end),
      });
    }
    finishToolbar();
  };

  // The note is linked to the first highlight it's made from, so new ones
  // are saved first and the note waits for them
  const handleNote = async () => {
    if (!toolbar) return;
    const { target, notePos } = toolbar;
    finishToolbar();

    if (target.kind === "highlight") {
      const highlight = highlightsRef.current.find(
        (h) => h.id === target.highlightIds[0],
      );
      if (highlight) onNote(notePos, highlight);
      return;
    }
    const saved = await onHighlight(
      target.segments.map((segment) => {
        const { draft, merge } = draftFor(segment, selectedColor);
        return { draft, merge };
      }),
      { withNote: true },
    );
    const first = saved.find((h): h is Highlight => !!h);
    if (first) onNote(notePos, first);
  };

  /** The lesson text the toolbar acts on, as the reader sees it now */
  const toolbarText = (target: ToolbarTarget) => {
    if (target.kind === "selection") {
      return target.segments.map((segment) => segment.text).join("\n");
    }
    const regions = Array.from(
      rootRef.current?.querySelectorAll<HTMLElement>(`[${REGION_ATTR}]`) ?? [],
    );
    return target.highlightIds
      .flatMap((id) => {
        const highlight = highlightsRef.current.find((h) => h.id === id);
        if (!highlight?.position) return [];
        const { start, end } = highlight.position;
        const region = regions.find((r) =>
          regionIds(r).includes(highlight.blockId),
        );
        return region ? [regionReader(region).slice(start, end)] : [];
      })
      .join("\n");
  };

  // Explain doesn't highlight. The selection and the toolbar stay (with focus
  // on Explain), so the reader can still pick a colour.
  const handleExplain = () => {
    if (!toolbar) return;
    const text = toolbarText(toolbar.target);
    if (text.trim()) onExplain?.(text);
  };

  const handleClick = (e: React.MouseEvent) => {
    // A drag that ends on a highlight is a selection, handled above
    if (!canHighlight || onMoveHighlight) return;
    if (!window.getSelection()?.isCollapsed) return;

    const piece = (e.target as HTMLElement).closest<HTMLElement>(
      `.${HIGHLIGHT_CLASS}`,
    );
    const region = piece?.closest<HTMLElement>(`[${REGION_ATTR}]`);
    const highlightId = Number(piece?.dataset.highlightId);
    const highlight = highlightsRef.current
      .filter(isSaved)
      .find((h) => h.id === highlightId);
    const home = region && rootRef.current && homeOf(rootRef.current, region);
    if (!piece || !region || !highlight || !home) return;

    setToolbar(highlightToolbar(piece, region, home, highlightId));
  };

  const toolbarTarget = toolbar?.target;
  const toolbarHighlight =
    toolbarTarget?.kind === "highlight"
      ? highlights.find((h) => h.id === toolbarTarget.highlightIds[0])
      : undefined;

  return (
    <HighlightsContext.Provider value={highlights}>
      <div
        ref={rootRef}
        onClick={handleClick}
        onMouseOver={(e) => lightNote(e, true)}
        onMouseOut={(e) => lightNote(e, false)}
        className={cn(className, active && "mode-selection")}
        data-highlight-mode={active ? selectedColor : undefined}
        style={
          active
            ? ({
                "--mode-selection": displayColor(selectedColor),
              } as React.CSSProperties)
            : undefined
        }
      >
        {children}
      </div>
      <div aria-live="polite" className="sr-only">
        <span key={announcement.n}>{announcement.text}</span>
      </div>
      {/* At the end of the block, right after its text, so Tab reaches it
          next and it scrolls with the text */}
      {canHighlight &&
        toolbar &&
        createPortal(
          <SelectionToolbar
            anchor={toolbar.anchor}
            selectedColor={toolbarHighlight?.color ?? selectedColor}
            isOnHighlight={toolbar.target.kind === "highlight"}
            undo={toolbar.undo}
            quickColor={
              auto && touch && toolbar.target.kind === "selection"
                ? selectedColor
                : undefined
            }
            onQuickHighlight={() => void autoHighlight(true)}
            onApplyColor={handleApplyColor}
            onDelete={handleDelete}
            onNote={handleNote}
            onExplain={
              onExplain && !onMoveHighlight ? handleExplain : undefined
            }
            onMoveHere={
              onMoveHighlight && toolbar.target.kind === "selection"
                ? handleMoveHere
                : undefined
            }
            onClose={closeToolbar}
          />,
          toolbar.home,
        )}
    </HighlightsContext.Provider>
  );
}

/**
 * HTML that highlights are drawn in, such as a callout's or an expandable's.
 * React leaves the HTML's DOM alone while `html` is unchanged, so the drawn
 * highlights stay put across renders.
 */
export function HighlightableHtml({
  ids,
  html,
  className,
}: {
  ids: number[];
  html: string;
  className?: string;
}) {
  const regionRef = useRef<HTMLDivElement>(null);
  const { highlights, key } = useRegionHighlights(ids);
  const highlightsRef = useRef(highlights);
  useEffect(() => {
    highlightsRef.current = highlights;
  });
  // React 19 sets the HTML again whenever this object is new, which would
  // wipe the drawn highlights, so it's new only when the HTML is
  const innerHtml = useMemo(() => ({ __html: html }), [html]);

  // Redrawn only when the HTML or its highlights change, so a re-render
  // leaves the reader's selection alone
  useEffect(() => {
    if (regionRef.current) {
      drawHighlights(regionRef.current, highlightsRef.current);
    }
  }, [html, key]);

  return (
    <div
      ref={regionRef}
      {...regionProps(ids)}
      className={className}
      dangerouslySetInnerHTML={innerHtml}
    />
  );
}

/**
 * Highlights in a read-only code editor, drawn as its marks. Spread
 * `regionProps` on the element around the editor, and pass `marks` and
 * `onCreateEditor` to the editor.
 */
export function useCodeHighlights(ids: number[], code: string) {
  const regionRef = useRef<HTMLDivElement>(null);
  const { highlights, key } = useRegionHighlights(ids);
  // New marks reconfigure the editor, so they're rebuilt only when `key`
  // says a highlight changed, not for each new highlights array
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt only when `key` says a highlight changed, not for each new highlights array
  const marks = useMemo(() => codeMarks(highlights, code), [key, code]);
  const onCreateEditor = useCallback((view: EditorView) => {
    if (regionRef.current) {
      setRegionReader(regionRef.current, codeEditorReader(view));
    }
  }, []);

  return {
    regionRef,
    regionProps: ids.length > 0 ? regionProps(ids) : {},
    marks,
    onCreateEditor,
  };
}
