# scripts/verify/stack.sh needs a setsid shim on macOS

Date: 2026-12-15
Author: Jaylen Zeng
Status: new

## What we learned

`stack.sh up` calls `setsid`, which macOS doesn't ship, so it dies with "setsid: command not found". Put a shim on PATH: `exec perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' "$@"`. Use `VERIFY_STRAPI_PORT=1347 VERIFY_APP_PORT=3010` when dev servers hold 1337/3000. It runs `next build`, so code edits need `stack.sh reset`.

## Why it matters

It's how agents drive a signed-in browser against fake data, and it fails on every Mac.

## Evidence

`scripts/verify/stack.sh:87`. To put a droplet in review, the API refuses `inReview`, so set `status='draft', in_review=1, review_round=1` in the throwaway SQLite. Sign in with the `e2e-test` provider (`lib/auth/test-signin.ts`) and the secret in the stack's state dir.
