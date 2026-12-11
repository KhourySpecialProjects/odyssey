# Throwaway local stack (ODY-978)

Strapi on SQLite plus the Next frontend, with fake seed data, for agents and developers who need a real app that is never shared dev or prod. No Docker.

```bash
bash scripts/verify/stack.sh up      # build, seed, start, wait until healthy
bash scripts/verify/stack.sh status  # what is running
bash scripts/verify/stack.sh down    # stop recorded PIDs, delete the temp dir
bash scripts/verify/stack.sh reset   # down + up
```

Needs `npm ci` done in `backend/` and `frontend/`, `openssl`, and ports 1337 and 3000 free (`VERIFY_STRAPI_PORT`, `VERIFY_APP_PORT` change them; hosts stay `127.0.0.1`).

`up` prints the URLs, the `STRAPI_ACCESS_TOKEN=` line and `E2E_BASE_URL=http://127.0.0.1:3000`. A second `up` on a running stack says so and exits 0.

## What it does

1. Writes state to `${VERIFY_STACK_DIR:-$TMPDIR/odyssey-verify}`: the SQLite file, generated secrets (`openssl rand`), PIDs, logs.
2. Builds Strapi (`npm run build`, skipped when `backend/src` and `backend/config` are unchanged), seeds the database with `seed.js` (Document Service, Strapi `createStrapi().load()`, so bootstrap runs too), and creates the `verify-stack` API token.
3. Starts `strapi start` (never `NODE_ENV=production`: `config/env/production/database.ts` forces Postgres), builds and starts Next on 3000.

## Seed (idempotent, found by fixed slug or email)

- Users in `seed-users.json`, one per role: `verify-user`, `verify-content-creator`, `verify-content-editor`, `verify-faculty`, `verify-system-admin` `@example.test`.
- Droplets `verify-classic-droplet` (v1 lesson), `verify-blocknote-droplet` (v2 lesson), `verify-quiz-droplet` (quiz block); all `published` and visible, no media.
- Playlist `react` (public, slug `react`) and an enrollment for `verify-user` in the first droplet.

The playlist is named `React` so the public playlist specs find `/p/react`. Droplet pages (`/d/...`) need sign-in, so they show only the login page until ODY-979 adds test sign-in; `/explore` and the content API show the droplets now.

## Safety

- Refuses to run if any Strapi or app URL is not `localhost` or `127.0.0.1`.
- Never reads, sources or copies any `.env*` file. Both Strapi and Next load `.env*` from their folders, so the script passes every variable they need explicitly (explicit env wins over files in both), points `DATABASE_FILENAME` into the temp dir, and blanks the AWS, Linear, Judge0, Piston, Slack, Anthropic and PostHog credentials and endpoints, and sends the AWS SDK's config files to `/dev/null`, so uploads and bug reports fail on the stack instead of reaching real services. A variable the script does not set (for example one only in `frontend/.env.local`) can still reach the app: keep such files free of anything you would not want a throwaway stack to use.
- Secrets are generated per stack, kept in the state dir (mode 600), never committed. Only the API token line is printed.
- `down` signals only the PIDs it recorded (and their process groups), never by process name.

## Point Playwright at it

```bash
E2E_BASE_URL=http://127.0.0.1:3000 PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium \
  npm --prefix frontend run test:e2e:local -- e2e/public
```

## Notes

The seeded emails live only in `seed-users.json`. The Next env is assembled in `build_next_env` in `stack.sh`.

## Test-only sign-in (ODY-979)

`up` also starts Next with `E2E_TEST_SIGNIN=1` and a generated `E2E_TEST_SIGNIN_SECRET` (kept in `$STATE/e2e-signin-secret`, never printed). The `e2e-test` credentials provider signs in only the emails in `seed-users.json`; the app refuses to start if the flag is set and any of `NEXTAUTH_URL`, `APP_URL`, `STRAPI_API_URL` or `NEXT_PUBLIC_STRAPI_API_URL` is not `localhost` or `127.0.0.1`. Playwright global setup saves one state per role in `frontend/e2e/.auth/`.

```bash
E2E_TEST_SIGNIN=1 E2E_TEST_SIGNIN_SECRET="$(cat <state>/e2e-signin-secret)" \
E2E_BASE_URL=http://127.0.0.1:3000 PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium \
  npm --prefix frontend run test:e2e:local -- e2e/local
```
