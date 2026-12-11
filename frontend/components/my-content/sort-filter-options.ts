import { FilterOption, SortFilterItem } from "@/lib/globals";

// Sort options shared across all creator tabs
const BASE_CREATOR_SORTING: SortFilterItem[] = [
  { label: "A–Z", slug: "name:asc", sortKey: "name:asc" },
  { label: "Z–A", slug: "name:desc", sortKey: "name:desc" },
  { label: "Newest", slug: "createdAt:desc", sortKey: "createdAt:desc" },
  { label: "Oldest", slug: "createdAt:asc", sortKey: "createdAt:asc" },
  {
    label: "Recently Updated",
    slug: "updatedAt:desc",
    sortKey: "updatedAt:desc",
  },
];

export const dropletCreatorSorting: SortFilterItem[] = BASE_CREATOR_SORTING;
export const playlistCreatorSorting: SortFilterItem[] = BASE_CREATOR_SORTING;
export const voyageCreatorSorting: SortFilterItem[] = BASE_CREATOR_SORTING;

// Default sort for creator pages: Recently Updated
export const CREATOR_DEFAULT_SORT: SortFilterItem = BASE_CREATOR_SORTING[4];

// Shared visibility options (applies to droplets, playlists, voyages)
const VISIBILITY_OPTIONS: FilterOption[] = [
  { label: "Active", value: "active" },
  { label: "Archived", value: "archived" },
];

export const DROPLET_CREATOR_FILTERS: {
  name: string;
  label: string;
  options: FilterOption[];
}[] = [
  {
    name: "visibility",
    label: "Visibility",
    options: VISIBILITY_OPTIONS,
  },
  {
    name: "focusArea",
    label: "Focus Area",
    options: [
      { label: "Personal", value: "personal" },
      { label: "Professional", value: "professional" },
      { label: "Technical", value: "technical" },
    ],
  },
  {
    name: "type",
    label: "Type",
    options: [
      { label: "Knowledge", value: "knowledge" },
      { label: "Skill", value: "skill" },
    ],
  },
  {
    name: "difficulty",
    label: "Difficulty",
    options: [
      { label: "Beginner", value: "beginner" },
      { label: "Intermediate", value: "intermediate" },
      { label: "Advanced", value: "advanced" },
    ],
  },
];

export const PLAYLIST_CREATOR_FILTERS: {
  name: string;
  label: string;
  options: FilterOption[];
}[] = [
  {
    name: "visibility",
    label: "Visibility",
    options: VISIBILITY_OPTIONS,
  },
  {
    name: "public",
    label: "Public/Private",
    options: [
      { label: "Public", value: "public" },
      { label: "Private", value: "private" },
    ],
  },
];

export const VOYAGE_CREATOR_FILTERS: {
  name: string;
  label: string;
  options: FilterOption[];
}[] = [
  {
    name: "visibility",
    label: "Visibility",
    options: VISIBILITY_OPTIONS,
  },
];

// Allowed URL params per tab — used by tab switching (to clear stale params)
// and by each grid's clearFilters handler
export const TAB_ALLOWED_PARAMS: Record<
  "droplets" | "playlists" | "voyages",
  string[]
> = {
  droplets: [
    "tab",
    "q",
    "sort",
    "status",
    "visibility",
    "focusArea",
    "type",
    "difficulty",
  ],
  playlists: ["tab", "q", "sort", "status", "visibility", "public"],
  voyages: ["tab", "q", "sort", "status", "visibility"],
};

/** The segmented status control, in display order. `all` clears the URL param. */
export const STATUS_SEGMENTS = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "In review" },
  { value: "changes", label: "Changes requested" },
  { value: "live", label: "Live copy" },
  { value: "published", label: "Published" },
] as const;

export type StatusSegment = (typeof STATUS_SEGMENTS)[number]["value"];

/** Reads the `status` URL param; unknown values (and old multi-select lists) fall back to the first known value or "all". */
export function parseStatusParam(raw: string | null): StatusSegment {
  const first = raw
    ?.split(",")
    .find((v) => STATUS_SEGMENTS.some((s) => s.value === v));
  return (first as StatusSegment | undefined) ?? "all";
}
