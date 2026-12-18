# v5 renames join tables, keeps old index names

Date: 2026-10-06
Author: Jaylen Zeng + Claude (ODY-605)
Status: promoted — `docs/agent/backend-architecture.md` ("Join tables renamed in v5")

## What we learned

The first v5 boot renames `*_links` to `*_lnk`, `*_components` to `*_cmps` and `files_related_morphs` to `files_related_mph`. Index names keep the old names, and the migration is one-way. `scripts/strapi-v5-cutover/unpublished-rows/01`/`02` use the v4 names on purpose; `03` was moved to the v5 names in playbook 2.2.

## Why it matters

Raw SQL written against v4 names fails on v5.

## Evidence

- `scripts/strapi-v5-cutover/unpublished-rows/`, for example `03-post-switch-verify.sql` (`enrollments_droplet_lnk`)
- `docs/playbooks/strapi-prod-migration-day.md` item 2.2
