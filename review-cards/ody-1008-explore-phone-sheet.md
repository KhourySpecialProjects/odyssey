title: Explore on phones: Filters (n) opens a bottom sheet (ODY-1008)
risk: 🟡 test on dev
kind: feature
---
Below 640 px the Explore bar shows only search, a "Filters (n)" button and Sort, and Filters opens a bottom sheet with the same filters, 44 px rows, Clear all and a "Show N droplets" button.

Stacked on ODY-256 (claude/ody-256-explore-filters-develop, base SHA d6fb56d6a3b4552782687a907347267d3854a688). Merge ODY-256 first; then this branch's ODY-1008 commits apply on develop.

**Test on dev:** At phone width (under 640 px) open Explore → the bar shows search, Filters and Sort; tap Filters, choose a Focus Area → the URL gets `focusArea=...`, the button reads "Filters (1)", and "Show N droplets" closes the sheet. At 640 px and up the bar looks the same as before.
**Overlaps:** claude/ody-256-explore-filters and claude/ody-256-explore-filters-develop (this branch is stacked on the second): `explore-toolbar.tsx`, `explore/page.tsx`, `explore-toolbar.test.tsx`.
**Suggested reviewer:** Awad
**Note:** `ExploreToolbar` gets one new optional prop, `resultCount`, which the page fills with the droplet count the tabs already show. The uncounted button reads "Show droplets" when it is missing.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
