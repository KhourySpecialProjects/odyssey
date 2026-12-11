"use client";

import { useState, type ReactElement } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipPortal,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Names an icon-only control in the collapsed sidebar on hover and focus.
 * The tooltip stays mounted while `enabled` is false (it just never opens),
 * so collapsing doesn't remount the control and drop the user's focus.
 */
export function RailTooltip({
  label,
  enabled,
  children,
}: {
  label: string;
  enabled: boolean;
  children: ReactElement;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={enabled && open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipPortal>
        <TooltipContent side="right" sideOffset={8}>
          {label}
        </TooltipContent>
      </TooltipPortal>
    </Tooltip>
  );
}
