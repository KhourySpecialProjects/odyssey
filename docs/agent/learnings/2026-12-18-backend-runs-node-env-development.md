# Deployed Strapi runs with NODE_ENV=development

Date: 2026-11-06
Author: Jaylen Zeng
Status: validated

## What we learned

`backend/ecs.dev.Dockerfile` and `ecs.prod.Dockerfile` default `ARG NODE_ENV=development`, and `prod-image-push.yml` passes no NODE_ENV build arg. So the dev and prod backends never load `backend/config/env/production/` (no `proxy: true`, no forced DB SSL, `APP_URL` unused, cookies not Secure).

## Why it matters

Don't assume production-mode Strapi anywhere: backend code gated on `NODE_ENV === "production"` never runs (why prod Slack messages never sent until ODY-902 removed the gate). Turning it on changes SSL, proxy trust and cookies, so rehearse on dev first.

## Evidence

All four ECS task definitions checked 2026-11-06: only the prod frontend sets `NODE_ENV=production`. The CloudWatch startup banner's "Environment" line confirms it.
