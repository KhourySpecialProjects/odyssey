import { Briefcase, Code, Sprout, type LucideIcon } from "lucide-react";

/** Focus-area icons. Not in a "use client" file, so server-rendered covers get real components. */
export const FOCUS_ICONS: Record<string, LucideIcon> = {
  technical: Code,
  professional: Briefcase,
  personal: Sprout,
};
