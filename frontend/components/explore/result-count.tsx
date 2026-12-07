const NOUNS = {
  droplets: ["droplet", "droplets"],
  playlists: ["playlist", "playlists"],
  voyages: ["voyage", "voyages"],
} as const;

/** "40 droplets" under the toolbar: the filtered and searched total, all pages. */
export function ResultCount({
  count,
  type,
}: {
  count: number;
  type: keyof typeof NOUNS;
}) {
  const [singular, plural] = NOUNS[type];
  return (
    <p aria-live="polite" className="text-muted text-sm">
      <strong className="text-ink font-semibold tabular-nums">{count}</strong>{" "}
      {count === 1 ? singular : plural}
    </p>
  );
}
