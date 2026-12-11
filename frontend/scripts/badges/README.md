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
review them and pick. `generate` picks nothing; the `pick` command is the
only thing that makes a pick.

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

Flags: `--droplet <id>`, `--limit <n>`, `--as-user <id>` (the creator saved for droplets
with no author; a droplet with an author keeps its first author), `--regenerate`, `--dry-run`,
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
Logs hold ids and reason codes only; badge titles and emblems appear only in
`review.html`, and droplet names in `picks.txt`. Once picked, students see a badge within about
15 minutes (the picked-badge cache).

## Backfill pick

```bash
$B pick --dry-run              # what would be picked and what is skipped; writes nothing
$B pick                        # asks for "yes", then picks
```

Open `review.html`, then edit `picks.txt`. Each line is
`<dropletId> <1|2|3|skip>  # note`; blank lines and `#` lines are ignored.
`1` takes Option 1 as seen on the review page, `skip` leaves the droplet
alone. `generate` run again keeps your choices, except for droplets whose options changed, which go back to `1`.
If `picks.txt` has a bad line, `generate` stops before spending anything and
names the line numbers; fix the file and run again.

`pick` checks the whole file before it picks anything. A bad line, a droplet
not in this run directory or an option number out of range stops the run with
the line number. Right before picking it re-reads every listed droplet and
skips, with a reason, any that is now in review, hidden, unpublished, a draft
copy, already picked or whose options changed since `review.html` was written.
It picks one droplet at a time and records each in `state.json`, so a re-run
never picks a droplet twice. Flags: `--as-user <id>` (used only for
droplets with no recorded user), `--dry-run`, `--yes` (skips the prompt).

Picking makes the chosen option the droplet's badge. There is no reset route:
undo is only by deleting the row in the Strapi admin (System Admin). Students
see new badges within about 15 minutes (the picked-badge cache).

Old-style redraw: stored options drawn before the current colour scheme are
redrawn on a plain `generate`, even without `--regenerate`. This needs the
ODY-1045 backend change (it reports each option's `promptVersion`) deployed
first. Without it `generate` warns and leaves old options alone.
