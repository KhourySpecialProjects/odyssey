import { AnnouncementType } from "@/types";
import { AnnouncementTypeTitle } from "@/lib/globals";

type FeedColor = {
  // Pill when active
  pillActive: string;
  // Pill when inactive (keeps the type's hue, muted)
  pillInactive: string;
  // Feed row: a stripe on the left and a faint tint, the old card's colours.
  // Mid tones work on light and dark, so rows need no dark: classes.
  row: string;
  // The row's icon, in the type's colour
  icon: string;
};

export const FEED_COLORS: Record<AnnouncementType, FeedColor> = {
  system: {
    pillActive:
      "border-slate-700 bg-white text-slate-700 dark:border-slate-200 dark:bg-slate-900 dark:text-slate-200",
    pillInactive:
      "border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
    row: "border-l-slate-400 bg-slate-500/5",
    icon: "text-slate-600 dark:text-slate-300",
  },
  droplet: {
    pillActive:
      "border-sky-700 bg-white text-sky-700 dark:border-sky-300 dark:bg-slate-900 dark:text-sky-300",
    pillInactive:
      "border-slate-200 bg-white text-sky-700 hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300",
    row: "border-l-sky-500 bg-sky-500/5",
    icon: "text-sky-700 dark:text-sky-300",
  },
  playlist: {
    pillActive:
      "border-emerald-700 bg-white text-emerald-700 dark:border-emerald-300 dark:bg-slate-900 dark:text-emerald-300",
    pillInactive:
      "border-slate-200 bg-white text-emerald-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300",
    row: "border-l-emerald-500 bg-emerald-500/5",
    icon: "text-emerald-700 dark:text-emerald-300",
  },
  group: {
    pillActive:
      "border-purple-700 bg-white text-purple-700 dark:border-purple-300 dark:bg-slate-900 dark:text-purple-300",
    pillInactive:
      "border-slate-200 bg-white text-purple-700 hover:border-purple-400 dark:border-slate-700 dark:bg-slate-900 dark:text-purple-300",
    row: "border-l-purple-500 bg-purple-500/5",
    icon: "text-purple-700 dark:text-purple-300",
  },
  friend: {
    pillActive:
      "border-amber-700 bg-white text-amber-700 dark:border-amber-300 dark:bg-slate-900 dark:text-amber-300",
    pillInactive:
      "border-slate-200 bg-white text-amber-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300",
    row: "border-l-amber-500 bg-amber-500/5",
    icon: "text-amber-700 dark:text-amber-300",
  },
  kudos: {
    pillActive:
      "border-fuchsia-700 bg-white text-fuchsia-700 dark:border-fuchsia-300 dark:bg-slate-900 dark:text-fuchsia-300",
    pillInactive:
      "border-slate-200 bg-white text-fuchsia-700 hover:border-fuchsia-400 dark:border-slate-700 dark:bg-slate-900 dark:text-fuchsia-300",
    row: "border-l-fuchsia-500 bg-fuchsia-500/5",
    icon: "text-fuchsia-700 dark:text-fuchsia-300",
  },
  review_feedback: {
    pillActive:
      "border-rose-700 bg-white text-rose-700 dark:border-rose-300 dark:bg-slate-900 dark:text-rose-300",
    pillInactive:
      "border-slate-200 bg-white text-rose-700 hover:border-rose-400 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-300",
    row: "border-l-rose-500 bg-rose-500/5",
    icon: "text-rose-700 dark:text-rose-300",
  },
  review_published: {
    pillActive:
      "border-teal-700 bg-white text-teal-700 dark:border-teal-300 dark:bg-slate-900 dark:text-teal-300",
    pillInactive:
      "border-slate-200 bg-white text-teal-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300",
    row: "border-l-teal-500 bg-teal-500/5",
    icon: "text-teal-700 dark:text-teal-300",
  },
  reminder: {
    pillActive:
      "border-[#2D7597] bg-white text-[#2D7597] dark:border-[#7CC0E0] dark:bg-slate-900 dark:text-[#7CC0E0]",
    pillInactive:
      "border-slate-200 bg-white text-[#2D7597] hover:border-[#2D7597]/60 dark:border-slate-700 dark:bg-slate-900 dark:text-[#7CC0E0]",
    row: "border-l-accent bg-accent/5",
    icon: "text-accent-text",
  },
};

/** The streak card's row, the amber of its old card */
export const STREAK_ROW = "border-l-amber-400 bg-amber-400/5";

export function feedColorFor(type: AnnouncementType | AnnouncementTypeTitle) {
  const key = (
    typeof type === "string" ? type : (type as string)
  ).toLowerCase() as AnnouncementType;
  return FEED_COLORS[key] ?? FEED_COLORS.system;
}
