title: Badges tab on the Activity page (ODY-991)
risk: 🟡 test on dev
kind: feature
---
Students get a Badges tab on their Activity page that lists every badge they've earned, newest finish first, joined from each finished droplet's picked badge at read time.

**Test on dev:** Sign in as a student who has finished a droplet that has a picked badge, open `/activity/badges`, and check the badge, droplet name, finish date and "N badges" count; then try a student with none for the empty state.

**Overlaps:** `feature/ui-overhaul` also changes `frontend/components/feed` (ODY-537/539 token and class sweeps), including the Activity nav, so expect a small merge conflict in `feed-left-nav.tsx`.

**Suggested reviewer:** Brady (badges)

## Checklist

- [x] Added tests
- [x] No `"use server"` file changed
