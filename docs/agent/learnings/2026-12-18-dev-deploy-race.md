# Two close merges to develop can leave dev on the older commit

Date: 2026-12-08
Author: Jaylen Zeng
Status: validated

## What we learned

`dev2-image-push.yml` has no `concurrency:` block. When two PRs merge seconds apart, both runs build `:latest` and force a new ECS deployment, and whichever finishes last wins, even if it's the older commit. `prod-image-push.yml` has the same gap.

## Why it matters

Every run is green, but dev serves code without the newer merge. It looks like a caching or code bug.

## Evidence

#1626 and #1627 merged 14 s apart on 2026-12-08; the #1626 run finished 20 s later and dev lacked #1627. Check: compare the runs' "Build and push" finish times (`gh run view <id> --json jobs`), then re-run the deploy for the develop tip. Proposed fix (not made, no ticket): `concurrency: { group: dev-deploy, cancel-in-progress: true }`.
