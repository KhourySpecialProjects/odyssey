"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { BadgePickerDialog } from "@/components/badges/badge-picker-dialog";

export type BadgeGateState = {
  /** ENABLE_BADGE_AI, read on the server. */
  enabled: boolean;
  /** The live droplet already has a picked badge. */
  hasBadge: boolean;
};

/**
 * Runs `action` now when the flag is off or a badge exists; otherwise asks for
 * a badge first and runs it after a pick or "continue without". Cancel drops it.
 */
export function useBadgeGate(
  droplet: { id: number; name: string; originalDropletId?: number | null },
  gate?: BadgeGateState,
  afterDone?: () => void,
): {
  run: (action: () => void) => void;
  open: () => void;
  dialog: ReactNode;
} {
  const [isOpen, setIsOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);

  const open = useCallback(() => setIsOpen(true), []);
  const run = useCallback(
    (action: () => void) => {
      if (!gate?.enabled || gate.hasBadge) return action();
      pending.current = action;
      setIsOpen(true);
    },
    [gate],
  );
  const onDone = useCallback(() => {
    const action = pending.current;
    pending.current = null;
    setIsOpen(false);
    action?.();
    afterDone?.();
  }, [afterDone]);
  const onCancel = useCallback(() => {
    pending.current = null;
    setIsOpen(false);
  }, []);

  const dialog = gate?.enabled ? (
    <BadgePickerDialog
      open={isOpen}
      dropletId={droplet.id}
      name={droplet.name}
      badgeDropletId={droplet.originalDropletId ?? droplet.id}
      onDone={onDone}
      onCancel={onCancel}
    />
  ) : null;
  return { run, open, dialog };
}
