# A blank next/image on prod can be one stuck optimizer key

Date: 2026-09-25
Author: Jaylen Zeng
Status: validated

## What we learned

The prod Next server once hung forever on exactly one `/_next/image` key (`url=/logo.png&w=384&q=75` with `Accept: image/webp`) while every other size and format of the same file worked. Next shares one in-flight promise per key with no timeout, so a stalled first request after deploy pins that key until the process restarts.

## Why it matters

It looks like a theme or code bug (the header logo was blank in light mode), and plain `curl` returns 200 because it doesn't send `Accept: image/webp`.

## Evidence

Reproduce with `curl -H "Accept: image/avif,image/webp,*/*"` on the exact srcset URL, varying `q` by 1. If only one key hangs, restarting the ECS tasks clears it. To harden: `unoptimized` or an SVG for the static logo (`components/header/logo.tsx` still uses `/logo.png`).
