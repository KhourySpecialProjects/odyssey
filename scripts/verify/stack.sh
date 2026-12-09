#!/usr/bin/env bash
# Throwaway local stack: Strapi on SQLite + Next, fake seed. Usage: stack.sh up|down|status|reset
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE="${VERIFY_STACK_DIR:-${TMPDIR:-/tmp}/odyssey-verify}"
STRAPI_URL="http://127.0.0.1:${VERIFY_STRAPI_PORT:-1337}"
APP_URL="http://127.0.0.1:${VERIFY_APP_PORT:-3000}"
MARKER=.odyssey-verify-stack
STRAPI_PORT="${STRAPI_URL##*:}"
APP_PORT="${APP_URL##*:}"

die() { echo "stack: $*" >&2; exit 1; }
log() { echo "stack: $*"; }

# Every URL the stack sets must be local.
require_local() {
  local u
  for u in "$@"; do
    [[ "$u" =~ ^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$ ]] || die "refusing non-local URL: $u"
  done
}

gen_secrets() {
  [[ -f "$STATE/secrets.sh" ]] && return
  local keys i
  keys="$(openssl rand -base64 16),$(openssl rand -base64 16),$(openssl rand -base64 16),$(openssl rand -base64 16)"
  (
    umask 077
    {
      echo "APP_KEYS='$keys'"
      for i in API_TOKEN_SALT ADMIN_JWT_SECRET TRANSFER_TOKEN_SALT JWT_SECRET ENCRYPTION_KEY NEXTAUTH_SECRET; do
        echo "$i='$(openssl rand -base64 32)'"
      done
    } >"$STATE/secrets.sh"
    openssl rand -hex 24 >"$STATE/e2e-signin-secret"
  )
}

# Explicit values (and blanks for anything risky) win over backend/.env.
build_strapi_env() {
  # shellcheck disable=SC1091
  source "$STATE/secrets.sh"
  local dbfile rel
  dbfile="$STATE/data.db"
  rel="$(node -e 'console.log(require("path").relative(process.argv[1], process.argv[2]))' "$ROOT/backend" "$dbfile")"
  STRAPI_ENV=(
    NODE_ENV=development HOST=127.0.0.1 PORT="$STRAPI_PORT"
    DATABASE_CLIENT=sqlite DATABASE_FILENAME="$rel" DATABASE_URL=
    APP_KEYS="$APP_KEYS" API_TOKEN_SALT="$API_TOKEN_SALT" ADMIN_JWT_SECRET="$ADMIN_JWT_SECRET"
    TRANSFER_TOKEN_SALT="$TRANSFER_TOKEN_SALT" JWT_SECRET="$JWT_SECRET" ENCRYPTION_KEY="$ENCRYPTION_KEY"
    FRONTEND_URL="$APP_URL" APP_URL="$APP_URL" SLACK_WEBHOOK_URL=
    AWS_S3_ACCESS_KEY= AWS_S3_SECRET_KEY= AWS_CDN_URL= AWS_S3_BUCKET= AWS_S3_ENDPOINT=
    VERIFY_STACK_DIR="$STATE" STRAPI_TELEMETRY_DISABLED=true
    FLAG_NPS=false FLAG_PROMOTE_EE=false
  )
}

# The one place the Next env is assembled (also for the test-only sign-in, ODY-979).
build_next_env() {
  # shellcheck disable=SC1091
  source "$STATE/secrets.sh"
  NEXT_ENV=(
    STRAPI_API_URL="$STRAPI_URL" NEXT_PUBLIC_STRAPI_API_URL="$STRAPI_URL"
    STRAPI_ACCESS_TOKEN="$(<"$STATE/strapi-token")"
    NEXTAUTH_URL="$APP_URL" APP_URL="$APP_URL" NEXTAUTH_SECRET="$NEXTAUTH_SECRET"
    AWS_ACCESS_KEY_ID= AWS_SECRET_ACCESS_KEY= AWS_SESSION_TOKEN= AWS_PROFILE=
    AWS_S3_BUCKET_NAME= AWS_S3_BUCKET_ROOT=
    AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_CONFIG_FILE=/dev/null
    LINEAR_API_KEY= LINEAR_TEAM_ID= LINEAR_BUG_LABEL_ID=
    JUDGE0_API_KEY= JUDGE0_API_URL= PISTON_API_URL= POSTHOG_PROJECT_ID=
    AZURE_AD_CLIENT_ID=verify-dummy AZURE_AD_CLIENT_SECRET=verify-dummy AZURE_AD_TENANT_ID=verify-dummy
    GITHUB_CLIENT_ID=verify-dummy GITHUB_CLIENT_SECRET=verify-dummy
    ANTHROPIC_API_KEY= POSTHOG_API_KEY= NEXT_PUBLIC_POSTHOG_HOST= NEXT_PUBLIC_POSTHOG_KEY=
    E2E_TEST_SIGNIN=1 E2E_TEST_SIGNIN_SECRET="$(<"$STATE/e2e-signin-secret")"
    AWS_S3_BUCKET_URL= AWS_CDN_URL= NO_PROXY=127.0.0.1,localhost NEXT_TELEMETRY_DISABLED=1
  )
}

alive() { [[ -f "$1" ]] && kill -0 "$(<"$1")" 2>/dev/null; }

port_busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

# Start a command in its own process group and record the PID.
spawn() {
  local name="$1"; shift
  setsid "$@" >"$STATE/$name.log" 2>&1 </dev/null &
  echo $! >"$STATE/$name.pid"
}

# Waits for a URL to answer with one of the codes.
wait_for() {
  local url="$1" codes="$2" limit="$3" pidfile="$4" start=$SECONDS code
  while ((SECONDS - start < limit)); do
    alive "$pidfile" || die "process died while waiting for $url (see $STATE/*.log)"
    code="$(curl --noproxy '*' -s -o /dev/null -w '%{http_code}' "$url" || true)"
    [[ " $codes " == *" $code "* ]] && return 0
    sleep 2
  done
  die "timed out waiting for $url"
}

stop_pid() {
  local f="$1" pid
  [[ -f "$f" ]] || return 0
  pid="$(<"$f")"
  # Only signal a group this script created (pgid == pid).
  if kill -0 "$pid" 2>/dev/null && [[ "$(ps -o pgid= -p "$pid" | tr -d ' ')" == "$pid" ]]; then
    kill -TERM -- "-$pid" 2>/dev/null || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -KILL -- "-$pid" 2>/dev/null || true
  fi
}

cmd_down() {
  stop_pid "$STATE/next.pid"
  stop_pid "$STATE/strapi.pid"
  # Only delete a directory this script created.
  if [[ -d "$STATE" ]]; then
    [[ -f "$STATE/$MARKER" ]] || die "refusing to delete $STATE: not created by stack.sh"
    rm -rf "$STATE"
  fi
  log "stopped; $STATE removed"
}

cmd_status() {
  local any=0
  if alive "$STATE/strapi.pid"; then log "strapi running (pid $(<"$STATE/strapi.pid")) $STRAPI_URL"; any=1; fi
  if alive "$STATE/next.pid"; then log "next running (pid $(<"$STATE/next.pid")) $APP_URL"; any=1; fi
  ((any)) || log "not running"
  return 0
}

needs_build() {
  [[ -f "$ROOT/backend/dist/.verify-built" ]] || return 0
  [[ -n "$(find "$ROOT/backend/src" "$ROOT/backend/config" "$ROOT/backend/package.json" -newer "$ROOT/backend/dist/.verify-built" -type f -print -quit)" ]]
}

cmd_up() {
  require_local "$STRAPI_URL" "$APP_URL"
  if alive "$STATE/strapi.pid" && alive "$STATE/next.pid"; then
    log "already running: $APP_URL (strapi $STRAPI_URL). Use 'reset' for a clean stack."
    return 0
  fi
  if [[ -d "$STATE" ]]; then
    if [[ -f "$STATE/$MARKER" ]]; then cmd_down; elif [[ -n "$(ls -A "$STATE")" ]]; then die "$STATE is not empty and not a stack dir"; fi
  fi
  port_busy "$STRAPI_PORT" && die "port $STRAPI_PORT is in use"
  port_busy "$APP_PORT" && die "port $APP_PORT is in use"
  [[ -d "$ROOT/backend/node_modules" && -d "$ROOT/frontend/node_modules" ]] || die "run npm ci in backend/ and frontend/ first"
  mkdir -p "$STATE"
  chmod 700 "$STATE"
  touch "$STATE/$MARKER"
  # A failed start stops its processes but keeps the logs.
  trap 'stop_pid "$STATE/next.pid"; stop_pid "$STATE/strapi.pid"' EXIT
  gen_secrets
  build_strapi_env

  local t0=$SECONDS t
  if needs_build; then
    log "building Strapi"
    (cd "$ROOT/backend" && env "${STRAPI_ENV[@]}" npm run build >"$STATE/strapi-build.log" 2>&1) || die "Strapi build failed (see $STATE/strapi-build.log)"
    touch "$ROOT/backend/dist/.verify-built"
  fi
  t=$((SECONDS - t0)); log "strapi build: ${t}s"

  t0=$SECONDS
  log "seeding"
  (cd "$ROOT/backend" && env "${STRAPI_ENV[@]}" node "$ROOT/scripts/verify/seed.js" >"$STATE/seed.log" 2>&1) || die "seed failed (see $STATE/seed.log)"
  t=$((SECONDS - t0)); log "seed: ${t}s"

  t0=$SECONDS
  (cd "$ROOT/backend" && spawn strapi env "${STRAPI_ENV[@]}" node_modules/.bin/strapi start)
  wait_for "$STRAPI_URL/_health" "204 200" 120 "$STATE/strapi.pid"
  t=$((SECONDS - t0)); log "strapi boot: ${t}s"

  build_next_env
  t0=$SECONDS
  log "building Next"
  (cd "$ROOT/frontend" && env -u NODE_ENV "${NEXT_ENV[@]}" npm run build >"$STATE/next-build.log" 2>&1) || die "Next build failed (see $STATE/next-build.log)"
  t=$((SECONDS - t0)); log "next build: ${t}s"

  t0=$SECONDS
  (cd "$ROOT/frontend" && spawn next env -u NODE_ENV "${NEXT_ENV[@]}" node_modules/.bin/next start -H 127.0.0.1 -p "$APP_PORT")
  wait_for "$APP_URL/" "200" 120 "$STATE/next.pid"
  t=$((SECONDS - t0)); log "next boot: ${t}s"
  trap - EXIT
  curl --noproxy '*' -sg -H "Authorization: Bearer $(<"$STATE/strapi-token")" \
    "$STRAPI_URL/api/droplets?filters[slug][\$startsWith]=verify-" | grep -q '"total":3' || die "seed check failed: expected 3 verify- droplets"

  echo "Strapi:  $STRAPI_URL"
  echo "App:     $APP_URL"
  echo "STRAPI_ACCESS_TOKEN=$(<"$STATE/strapi-token")"
  echo "E2E_BASE_URL=$APP_URL"
  echo "E2E_TEST_SIGNIN=1"
  # shellcheck disable=SC2016
  echo "E2E_TEST_SIGNIN_SECRET=\"\$(cat $STATE/e2e-signin-secret)\""
}

case "${1:-}" in
  up) cmd_up ;;
  down) cmd_down ;;
  status) cmd_status ;;
  reset) cmd_down; cmd_up ;;
  *) die "usage: stack.sh up|down|status|reset" ;;
esac
