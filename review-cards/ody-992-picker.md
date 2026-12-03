title: Pick a badge when submitting or publishing a droplet (ODY-992)
risk: 🟡 test on dev
kind: major
---
## Walkthrough

When an author submits a new droplet for review, or publishes it, a dialog now asks them to pick one of Claude's 3 badges. The draft sidebar also gets a Badge section to see the badge, or to add one to an older droplet. It only shows when the `ENABLE_BADGE_AI` flag is on.

## Changes

| Layer / Files | Summary |
| --- | --- |
| **Picker dialog**<br>`components/badges/badge-picker-dialog.tsx` | Shows "Designing your badges…", then the 3 options as a radio group of badges. Authors can ask for new options, pick one (saved with `pickDropletBadge`), or continue without a badge when badges can't be made. Error text comes from `BADGE_ERROR_COPY`. |
| **Gate hook**<br>`hooks/use-badge-gate.tsx` | Runs the action at once when the flag is off or a badge exists. Otherwise opens the picker and runs the action after a pick or "continue without". Cancel drops it. |
| **Submit and publish buttons**<br>`content-action-button.tsx`, `publish-draft-button.tsx` | Request review, publish and publish changes ask for a badge first, before their confirm dialog. Review actions never ask. |
| **Sidebar and data**<br>`draft/sidebar.tsx`, `draft-layout-shell.tsx`, `draft/d/[slug]/layout.tsx`, `types/droplet-badge.ts` | The layout reads the flag on the server and the live droplet's picked badge, and passes them down. The Badge section shows the badge, or a "Pick a badge" button for authors. It is read-only in review. |
| **Tests**<br>`tests/components/badges/`, `tests/components/draft/` | Dialog states, submit waits for the pick, existing badge or flag off skips the dialog, sidebar section states. |

## How it flows

```mermaid
sequenceDiagram
  participant U as Author
  participant B as ContentActionButton
  participant G as useBadgeGate
  participant D as BadgePickerDialog
  participant S as Server actions
  U->>B: clicks Submit for review
  B->>G: run
  G->>D: open when no badge
  D->>S: generateBadgeOptions
  U->>D: picks and confirms
  D->>S: pickDropletBadge
  D->>G: onDone
  G->>B: show confirm dialog, then submitForReview
```

**Estimated review effort:** 3 (Moderate) · ~25 minutes
**Merge risk:** Low. Behind a flag, and flag off changes nothing. The submit and publish click now goes through the gate when the flag is on.
**Depends on:** stacked on #1547, and carries ODY-990 + ODY-989 (#1545/#1546) as cherry-picks until they reach `feature/ui-overhaul`; don't merge before then.
**Overlaps:** `content-action-button.tsx` (ODY-1012); #1547 for the base.
**Suggested reviewers:** `JaylenZeng`, `AwadBuisir10`
**Reviews:** 2 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 10161 · backend jest ✓ 770 · frontend build ✓ · ckeditor ✓ · backend build ✓ · 27b97c3e
**Note:** No new `"use server"` export. `PublishDraftButton` has no callers yet, so its gate is not used.
**Note:** Open question: the picker comes before the submit and publish confirm dialogs.
**Note:** Known nits: a System Admin or Faculty non-author publishing directly also gets the picker; the picker ribbon shows the stored title, not the current droplet name.

## How to test on dev

1. Set `ENABLE_BADGE_AI=true`, open a new draft with no badge and click Submit for review → "Designing your badges…", then 3 badges.
2. Use the arrow keys on the options, then Pick → the submit confirm dialog opens and submitting works.
3. Click New options → a new set appears.
4. Submit a droplet that already has a badge → no picker.
5. Open the sidebar of an older droplet without a badge → Badge section with "Pick a badge".
6. Set the flag off → no dialog and no Badge section.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
