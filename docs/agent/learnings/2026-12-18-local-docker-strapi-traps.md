# Local Docker Strapi failures that look like something else

Date: 2026-11-24
Author: Jaylen Zeng
Status: validated

## What we learned

- `docker-compose.yml` bind-mounts `./backend/yarn.lock`, which doesn't exist, so Docker creates an empty directory there. Then `npm install` in `backend/` fails with `ERR_INVALID_ARG_TYPE ... "path" ... Received null` (or `npm ci` says EUSAGE "no package-lock.json"), and package-lock.json isn't written. Fix: `rmdir backend/yarn.lock`. It comes back whenever the container is recreated; the lasting fix is dropping that mount from `docker-compose.yml` (a human change; agents don't edit that file).
- The container also mounts `backend/package.json` as a single file. A branch switch that rewrites it leaves the mount on a deleted file: `ENOENT ... '/opt/package.json'`. Fix: `docker restart strapi`.
- `role "strapi_user" does not exist` usually means another Postgres (e.g. Homebrew) holds port 5432, not lost credentials. Check `lsof -nP -iTCP:5432 -sTCP:LISTEN`.
- A running `strapi develop` hot-reloads whatever branch you switch to against the same DB, and schema sync can drop tables for types that branch lacks. Stop servers before switching.

## Why it matters

Each one reads like an npm, Strapi or auth bug and costs an hour.

## Evidence

Seen 2026-10-01, 10-21, 11-02, 11-03 and 11-24. For the first, `npm --loglevel silly` shows `shrinkwrap failed to load ... EISDIR`.
