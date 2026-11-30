#!/usr/bin/env bash
# Sorts claude/ branches into delete, keep and ask once a swarm's work is done.
# A person runs the delete, not an agent: agents never change the remote.
#
#   bash .claude/scripts/swarm-cleanup.sh --request <thread ts>  # one Manager request's branches
#   bash .claude/scripts/swarm-cleanup.sh claude/a claude/b       # just these
#   bash .claude/scripts/swarm-cleanup.sh --all                   # every claude/ branch on origin
#   add --yes to delete the "delete" branches from origin (it asks first)
#
# delete  on develop or production, or its PR merged there; or docs only
#         (plan, review, card, report) for work that has no live branch left
# keep    PR open, PR merged into a branch not on develop yet, or commits
#         that exist only on this branch
# ask     PR closed unmerged, docs tied to no ticket, or someone else's
#         branch (--request lists only the owner's own, so it never asks this)

set -u
MODE=list; REQ=""; YES=0; STATE=".claude/manager-state.json"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
: > "$TMP/args"

while [ $# -gt 0 ]; do
  case "$1" in
    --request) MODE=request; REQ="${2:-}"; shift ;;
    --all) MODE=all ;;
    --state) STATE="${2:-}"; shift ;;
    --yes) YES=1 ;;
    -h|--help) sed -n '2,16p' "$0"; exit 0 ;;
    claude/*) echo "$1" >> "$TMP/args" ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

if [ "$YES" -eq 1 ] && [ -n "${CLAUDECODE:-}" ]; then
  echo "Refusing --yes inside Claude Code: agents don't delete remote branches." >&2
  echo "Run the same command yourself, in your own terminal." >&2
  exit 2
fi
if [ "$MODE" = list ] && [ ! -s "$TMP/args" ]; then
  echo "name claude/ branches, or use --request <ts> or --all (see --help)" >&2; exit 2
fi
for c in gh jq; do command -v "$c" >/dev/null || { echo "needs $c" >&2; exit 1; }; done
git fetch --quiet --prune origin || { echo "git fetch failed" >&2; exit 1; }

git for-each-ref --format='%(refname:lstrip=3)' 'refs/remotes/origin/claude/' > "$TMP/all"

case "$MODE" in
  all) cp "$TMP/all" "$TMP/targets" ;;
  list) sort -u "$TMP/args" > "$TMP/targets" ;;
  request)
    [ -f "$STATE" ] || { echo "no state file at $STATE" >&2; exit 1; }
    jq -e --arg ts "$REQ" '.requests[$ts]' "$STATE" >/dev/null 2>&1 ||
      { echo "no request $REQ in $STATE" >&2; exit 1; }
    # Branch names sit in several places (branches, runs.*.branch, runs.*.prs), so take them all.
    jq -r --arg ts "$REQ" '.requests[$ts] | .. | strings | select(startswith("claude/"))' "$STATE" |
      sort -u > "$TMP/targets" ;;
esac

# One PR per head branch: open beats merged beats closed.
gh pr list --state all --limit 3000 --json number,state,headRefName,baseRefName,author \
  --jq '.[] | select(.headRefName | startswith("claude/")) | [.headRefName, .number, .state, .baseRefName, .author.login] | @tsv' \
  > "$TMP/prs.raw" || { echo "gh pr list failed" >&2; exit 1; }
awk -F'\t' '{ r = ($3 == "OPEN") ? 1 : ($3 == "MERGED") ? 2 : 3; print r "\t" $0 }' "$TMP/prs.raw" |
  sort -t "$(printf '\t')" -k1,1n | cut -f2- | awk -F'\t' '!seen[$1]++' > "$TMP/prs"

ME_LOGIN="$(gh api user --jq .login 2>/dev/null || true)"
ME_EMAIL="$(git config user.email || true)"
DOCS_RE='^(docs/(plans|reviews|spikes)/|review-cards/|dependabot-reports/|[A-Z][A-Z-]*REPORT\.md$)'

on() { # on <base> <branch>: every commit of branch is already on base
  git rev-parse --verify --quiet "refs/remotes/origin/$1" >/dev/null &&
    [ "$(git rev-list --count "origin/$1..origin/$2")" -eq 0 ]
}

# Pass 1, over every claude/ branch (docs branches need the others' state):
# branch  status  reason  kind  keys  owner  mine
while IFS= read -r b; do
  files="$(git diff --name-only "origin/develop...origin/$b")"
  kind=code
  if [ -n "$files" ] && ! printf '%s\n' "$files" | grep -qvE "$DOCS_RE"; then kind=docs; fi
  # Keys tie docs to the work they describe: ticket numbers, and card names.
  if [ "$kind" = docs ]; then
    keys="$( { echo "$b"; printf '%s\n' "$files"; } | grep -oiE 'ody-[0-9]+' | tr 'A-Z' 'a-z'
             printf '%s\n' "$files" | sed -n 's#^review-cards/\(.*\)\.md$#claude/\1#p' )"
  else
    keys="$(echo "$b" | grep -oiE 'ody-[0-9]+' | tr 'A-Z' 'a-z'; echo "$b")"
  fi
  keys="$(printf '%s\n' "$keys" | sort -u | tr '\n' ' ')"

  IFS=$'\t' read -r _ num state base author <<EOF
$(awk -F'\t' -v b="$b" '$1 == b' "$TMP/prs")
EOF
  if on develop "$b"; then status=delete; reason="on develop"
  elif on production "$b"; then status=delete; reason="on production"
  elif [ "${state:-}" = OPEN ]; then status=keep; reason="PR #$num open → $base"
  elif [ "${state:-}" = MERGED ]; then
    if [ "$base" = develop ] || [ "$base" = production ]; then
      status=delete; reason="PR #$num merged into $base"
    elif ! git rev-parse --verify --quiet "refs/remotes/origin/$base" >/dev/null; then
      status=ask; reason="PR #$num merged into $base, which is gone: check it reached develop"
    elif on develop "$base"; then status=delete; reason="PR #$num merged into $base, which is on develop"
    else status=keep; reason="PR #$num merged into $base, which isn't on develop yet"
    fi
  elif [ "${state:-}" = CLOSED ]; then status=ask; reason="PR #$num closed without merging"
  elif [ -z "$files" ]; then status=delete; reason="no changes from develop"
  elif [ "$kind" = docs ]; then status=pending; reason=""
  else status=keep; reason="no PR, and commits not on develop: $(git rev-list --count "origin/develop..origin/$b")"
  fi

  email="$(git log -1 --format=%ae "origin/$b")"
  owner="${author:-$(git log -1 --format=%an "origin/$b")}"
  mine=no
  { [ -n "${author:-}" ] && [ "$author" = "$ME_LOGIN" ]; } || { [ -z "${author:-}" ] && [ "$email" = "$ME_EMAIL" ]; } && mine=yes
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$b" "$status" "$reason" "$kind" "$keys" "$owner" "$mine"
  num=""; state=""; base=""; author=""
done < "$TMP/all" > "$TMP/pass1"

# Pass 2: docs go once nothing they cover is still live.
awk -F'\t' '$4 == "code" && ($2 == "keep" || $2 == "ask") {
  n = split($5, k, " "); for (i = 1; i <= n; i++) print k[i] "\t" $1 " (" $2 ")" }' "$TMP/pass1" > "$TMP/live"
awk -F'\t' -v OFS='\t' -v mode="$MODE" -v q="'" 'NR == FNR { if (!($1 in live)) live[$1] = $2; next }
  $2 == "pending" {
    n = split($5, k, " "); hit = ""
    for (i = 1; i <= n; i++) if (k[i] in live) { hit = live[k[i]]; break }
    if (hit != "") { $2 = "keep"; $3 = "docs for " hit ", not settled yet" }
    else if (n == 0) { $2 = "ask"; $3 = "docs only, tied to no ticket or branch" }
    else { $2 = "delete"; $3 = "docs only; the work it covers has no live branch" }
  }
  # Pass 3: outside --request, never offer to delete a branch owned by someone else.
  mode != "request" && $2 == "delete" && $7 == "no" { $2 = "ask"; $3 = $6 q "s branch: " $3 "; ask them first" }
  { print }' "$TMP/live" "$TMP/pass1" > "$TMP/sorted"

# Report only the targets, delete first.
while IFS= read -r b; do
  grep -q -x -F "$b" "$TMP/all" || echo "gone	$b	-	already deleted from origin"
done < "$TMP/targets" > "$TMP/gone"
awk -F'\t' 'NR == FNR { t[$1] = 1; next } ($1 in t) {
  r = ($2 == "delete") ? 1 : ($2 == "keep") ? 2 : 3; print r "\t" $2 "\t" $1 "\t" $6 "\t" $3 }' \
  "$TMP/targets" "$TMP/sorted" | sort -t "$(printf '\t')" -k1,1n -k3,3 | cut -f2- > "$TMP/report"
cat "$TMP/report" "$TMP/gone" | awk -F'\t' '{ printf "%-6s  %-48s  %-12s  %s\n", $1, $2, $3, $4 }'

awk -F'\t' '$1 == "delete" { print $2 }' "$TMP/report" > "$TMP/delete"
n_del="$(wc -l < "$TMP/delete" | tr -d ' ')"
n_keep="$(awk -F'\t' '$1 == "keep"' "$TMP/report" | wc -l | tr -d ' ')"
n_ask="$(awk -F'\t' '$1 == "ask"' "$TMP/report" | wc -l | tr -d ' ')"
echo
echo "summary: delete $n_del · keep $n_keep · ask $n_ask · gone $(wc -l < "$TMP/gone" | tr -d ' ')"

if [ "$YES" -eq 0 ]; then
  [ "$n_del" -gt 0 ] && echo "Dry run. To delete the $n_del \"delete\" branches, run this again with --yes in your own terminal."
  exit 0
fi
[ "$n_del" -eq 0 ] && { echo "Nothing to delete."; exit 0; }
printf 'Delete these %s branches from origin? [y/N] ' "$n_del"
read -r answer < /dev/tty || { echo; echo "needs a terminal to confirm" >&2; exit 2; }
case "$answer" in y|Y|yes) ;; *) echo "Nothing deleted."; exit 0 ;; esac
xargs -n 20 git push --quiet origin --delete < "$TMP/delete" && echo "Deleted $n_del branches."
