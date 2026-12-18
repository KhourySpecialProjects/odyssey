# Constants imported from a "use client" file are undefined in Server Components

Date: 2026-12-17
Author: Jaylen Zeng
Status: new

## What we learned

A Server Component that imports a constant or map (not a component) from a `"use client"` module gets a client reference, not the value. `MAP[key] ?? MAP.fallback` then puts `$undefined` in the RSC payload and the page crashes in the browser with React error #130.

## Why it matters

Jest renders without the client boundary and `next build` passes, so only the deployed page breaks. It took down dev /home after the Design B merge. Keep shared constants in plain modules.

## Evidence

The home hero's `CoverArt` read `FOCUS_ICONS` from a client card file (fixed in #1681). To debug #130 on a deployed page: `fetch(route, { headers: { RSC: "1" } })` and search the text for `"$undefined"`.
