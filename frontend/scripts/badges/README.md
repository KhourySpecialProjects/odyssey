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
