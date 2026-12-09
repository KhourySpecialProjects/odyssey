# Badge emblem preview (ODY-989)

Shows the 3 emblem options Claude designs for droplets and writes them to an
HTML page. It saves nothing to Strapi. Run from `frontend/`:

```bash
npx tsx --conditions=react-server --env-file=.env.local scripts/badges/preview.ts --droplet 123
npx tsx --conditions=react-server --env-file=.env.local scripts/badges/preview.ts --sample 10
```

Needs `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_STRAPI_API_URL` and `STRAPI_ACCESS_TOKEN`.
`--droplet` can repeat; `--sample n` takes the n newest published droplets.
It prints a cost estimate and asks first (`--yes` skips). The page is
`scripts/badges/runs/<date>-badges/preview.html`. It shows each option in the
real `DropletBadge` (frame, ribbon and the app's Tailwind classes) at the lg
and sm sizes. `--conditions=react-server`
makes `server-only` a no-op outside Next.

# Backfill (ODY-1045)

Makes badge options for published droplets that have none, so a person can
review them and pick. `generate` picks nothing; a pick is permanent and the
`pick` command (a later PR) is the only thing that makes one.

```bash
B="npx tsx --conditions=react-server --env-file=.env.local scripts/badges/backfill.ts"
$B generate --dry-run          # counts and skip reasons; no Claude, no writes, no files
$B generate --droplet 123      # one or more droplets (repeatable)
$B generate --limit 5          # at most 5 droplets sent to Claude
$B generate                    # every eligible droplet
```

Eligible: `status = published`, not hidden, not a draft copy
(`originalDropletId` null), not in review and no picked badge. Every other
droplet is reported as skipped with its reason.

Flags: `--droplet <id>`, `--limit <n>`, `--as-user <id>` (the user saved as the
creator; default is the droplet's first author), `--regenerate`, `--dry-run`,
`--yes` (skips the cost prompt), `--concurrency <1-4>` (default 2). Needs
`ANTHROPIC_API_KEY` (not for `--dry-run`), `NEXT_PUBLIC_STRAPI_API_URL` and
`STRAPI_ACCESS_TOKEN`.

Files go in `scripts/badges/runs/backfill-<host>/` (one directory per Strapi
host, gitignored):

- `state.json`: what this directory has saved, kept between runs.
- `review.html`: every reviewable droplet's options in the real badge, as Option 1-3.
- `picks.txt`: one `<dropletId> <1|2|3|skip>` line per droplet, `1` by default.

Resume rules: droplets that already have stored options are reused, not
regenerated. `--regenerate` redraws them, except those this directory already
saved; name those with `--droplet` to redraw them. After a crash, run the same
command again. The one gap is a crash between a Claude response and its save,
which can pay for at most `--concurrency` droplets twice. Do not run two
`generate`s at once against the same host: they share `state.json`.

Until a pick happens, the stored options show in the author's picker. A 409 on
save is logged (`emblem_conflict`, or `picked_meanwhile`) and the run moves on.
Logs hold ids and reason codes only; titles and emblems appear only in
`review.html` and `picks.txt`. Once picked, students see a badge within about
15 minutes (the picked-badge cache).
