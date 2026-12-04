"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { HIGHLIGHT_COLORS, displayColor } from "@/lib/highlight-colors";
import { useHighlightModeStore } from "@/stores/highlight-mode-store";

/** Highlight mode's switch and, while it's on, its colour swatches. Sits in the Notes toolbar row. */
export function HighlightModeControl() {
  const on = useHighlightModeStore((s) => s.on);
  const color = useHighlightModeStore((s) => s.color);
  const setOn = useHighlightModeStore((s) => s.setOn);
  const setColor = useHighlightModeStore((s) => s.setColor);
  const group = useRef<HTMLDivElement>(null);

  const move = (e: React.KeyboardEvent, index: number) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next =
      (index + step + HIGHLIGHT_COLORS.length) % HIGHLIGHT_COLORS.length;
    setColor(HIGHLIGHT_COLORS[next].color);
    const radios =
      group.current?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[next]?.focus();
  };

  return (
    <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => setOn(!on)}
        className="text-fg flex items-center gap-1.5 rounded text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
      >
        <span
          aria-hidden
          className={cn(
            "flex h-4 w-7 items-center rounded-full border px-0.5 transition-colors",
            on ? "border-strong bg-muted" : "bg-subtle",
          )}
        >
          <span
            className={cn(
              "h-3 w-3 rounded-full border transition-transform",
              on ? "translate-x-3 bg-current" : "bg-surface",
            )}
          />
        </span>
        Highlight mode
      </button>
      {on && (
        <div
          ref={group}
          role="radiogroup"
          aria-label="Highlight mode colour"
          className="flex items-center gap-1"
        >
          {HIGHLIGHT_COLORS.map(({ color: c, label }, i) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === color}
              aria-label={label}
              title={label}
              tabIndex={c === color ? 0 : -1}
              onClick={() => setColor(c)}
              onKeyDown={(e) => move(e, i)}
              style={{ backgroundColor: displayColor(c) }}
              className={cn(
                "h-5 w-5 rounded-full border focus-visible:ring-2 focus-visible:outline-none",
                c === color && "border-strong border-2",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
