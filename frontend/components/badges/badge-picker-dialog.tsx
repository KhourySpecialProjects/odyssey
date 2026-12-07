"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { DropletBadge } from "@/components/badges/droplet-badge";
import { generateBadgeOptions } from "@/lib/actions/badge-options";
import {
  pickDropletBadge,
  type PickDropletBadgeError,
} from "@/lib/actions/droplet-badge";
import {
  BADGE_ERROR_COPY,
  type BadgeOptionsError,
  type BadgeOptionsResult,
} from "@/lib/badges/options";
import { badgeTitle } from "@/lib/badges/ribbon";
import { cn } from "@/lib/utils";

type Option = { id: number; title: string; emblemSvg: string };

const PICK_ERROR_COPY: Record<PickDropletBadgeError, string> = {
  unauthenticated: BADGE_ERROR_COPY.unauthorized,
  forbidden: BADGE_ERROR_COPY.forbidden,
  in_review: BADGE_ERROR_COPY.in_review,
  invalid_input: BADGE_ERROR_COPY.unavailable,
  not_found: BADGE_ERROR_COPY.unavailable,
  already_picked: BADGE_ERROR_COPY.already_picked,
  failed: BADGE_ERROR_COPY.unavailable,
};

export interface BadgePickerDialogProps {
  open: boolean;
  /** The draft (or droplet) being submitted; the pick is checked against it. */
  dropletId: number;
  /** The droplet's current name: the ribbon follows it, as on the sidebar and Recap. */
  name: string;
  /** Where options and the pick live: the live droplet for an edit draft. */
  badgeDropletId?: number;
  /** The badge is saved, or the creator chose to go on without one. */
  onDone: () => void;
  /** The creator closed the dialog: stop what they were doing. */
  onCancel: () => void;
}

export function BadgePickerDialog({
  open,
  dropletId,
  name,
  badgeDropletId = dropletId,
  onDone,
  onCancel,
}: BadgePickerDialogProps) {
  const [options, setOptions] = useState<Option[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);
  const request = useRef(0);

  const load = useCallback(
    async (regenerate: boolean) => {
      const mine = ++request.current;
      setLoading(true);
      setError(null);
      setSelected("");
      // A rejected action (network drop, stale deploy) must not leave the dialog loading
      const result = await generateBadgeOptions(
        badgeDropletId,
        regenerate ? { regenerate: true } : undefined,
      ).catch((): BadgeOptionsResult => ({ ok: false, error: "unavailable" }));
      if (mine !== request.current) return;
      setLoading(false);
      if (result.ok) {
        setOptions(result.options);
      } else if (result.error === "already_picked") {
        onDone();
      } else {
        setOptions([]);
        setError(BADGE_ERROR_COPY[result.error as BadgeOptionsError]);
      }
    },
    [badgeDropletId, onDone],
  );

  useEffect(() => {
    if (!open) return;
    void load(false);
    const counter = request; // bumped at cleanup to void the load in flight
    return () => {
      counter.current++;
    };
    // Load once per opening, not when the caller's callbacks change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, badgeDropletId]);

  const pick = async () => {
    setSaving(true);
    setError(null);
    const result = await pickDropletBadge(dropletId, Number(selected)).catch(
      () => null,
    );
    setSaving(false);
    // A rejected action shows the error, so Cancel and Continue work again
    if (!result) setError(BADGE_ERROR_COPY.unavailable);
    else if (result.ok || result.error === "already_picked") onDone();
    else setError(PICK_ERROR_COPY[result.error]);
  };

  const busy = loading || saving;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onCancel();
      }}
      title="Pick a badge"
      description="Claude designed 3 badges for this droplet. Pick the one you like."
      size="lg"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
          {error && (
            <Button
              type="button"
              variant="outline"
              onClick={onDone}
              disabled={saving}
            >
              Continue without a badge
            </Button>
          )}
          {options.length > 0 && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => void load(true)}
                disabled={busy}
              >
                New options
              </Button>
              <Button type="button" onClick={pick} disabled={busy || !selected}>
                {saving ? "Saving…" : "Pick"}
              </Button>
            </>
          )}
        </>
      }
    >
      {loading && (
        <p
          role="status"
          className="py-8 text-center text-sm text-slate-600 dark:text-slate-400"
        >
          Designing your badges…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {!loading && options.length > 0 && (
        <RadioGroup
          value={selected}
          onValueChange={setSelected}
          aria-label="Badge options"
          className="grid-cols-1 justify-items-center gap-4 sm:grid-cols-3"
        >
          {options.map((option, i) => (
            <label
              key={option.id}
              // Hover, keyboard focus and the chosen option lift and highlight; no motion when reduced
              className={cn(
                "flex cursor-pointer rounded-xl p-2 ring-2 ring-transparent transition duration-200 ease-out motion-reduce:transition-none",
                "hover:scale-105 hover:bg-sky-50 hover:ring-sky-300 dark:hover:bg-sky-950/40",
                "has-[:focus-visible]:scale-105 has-[:focus-visible]:ring-sky-600",
                "has-[[data-state=checked]]:scale-105 has-[[data-state=checked]]:bg-sky-50 has-[[data-state=checked]]:ring-sky-600 dark:has-[[data-state=checked]]:bg-sky-950/40",
                "motion-reduce:hover:scale-100 motion-reduce:has-[:focus-visible]:scale-100 motion-reduce:has-[[data-state=checked]]:scale-100",
              )}
            >
              <RadioGroupItem
                value={String(option.id)}
                aria-label={`Option ${i + 1}: ${badgeTitle(name, option.title)}`}
                className="sr-only"
              />
              <DropletBadge
                title={badgeTitle(name, option.title)}
                emblemSvg={option.emblemSvg}
                size="md"
              />
            </label>
          ))}
        </RadioGroup>
      )}
    </ResponsiveDialog>
  );
}
