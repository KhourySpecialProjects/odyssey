title: Bug-fix bundle 4: Explore, Activity and two small security fixes (ODY-472, ODY-496, ODY-473, ODY-623, ODY-719)
risk: 🔴 careful
kind: bug
---
Five fixes: nothing can be dragged into the lesson editor from the page (ODY-472), Explore cards in a row are the same height (ODY-496), a favorited droplet you never started shows in Activity favorites (ODY-473), the frontend container stops printing secrets at startup (ODY-623), and the lesson lock 409 response returns only the holder's id, firstName and lastName (ODY-719).

**Careful:** ODY-623 removes the print lines in `frontend/set_env.sh` that exposed secrets (check nothing else was dropped), and ODY-719 changes an auth response (`toLockHolder` must return only id, firstName and lastName).
**Test on dev:**
- [ ] ODY-472: drag a button or link card onto the lesson editor or a text box → nothing is dropped.
- [ ] ODY-496: open Explore with cards of different title length → cards in a row are the same height, footers at the bottom.
- [ ] ODY-473: favorite a droplet you never started → it shows in Activity favorites.
- [ ] ODY-623: start the frontend container and read its logs → no secrets file, secrets listing or PostHog variables.
- [ ] ODY-719: open a lesson locked by someone else → the 409 `lockedBy` has only id, firstName and lastName.

**Overlaps:** none
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
