title: Friend, block and feed actions act only for the signed-in user (ODY-506)
risk: 🔴 careful
kind: bug

---

Friend, block, kudos and feed actions used to trust the user id the browser sent, so anyone could unblock for someone else or post as someone else; they now always act as the signed-in user, and system announcements can no longer be posted from the browser.

**Reviews:** 3 of 3 · last verdict ship
**Checks:** checks: prettier ✓ · eslint ✓ · frontend jest ✓ 9954 · backend jest ✓ 790 · frontend build ✓ · ckeditor ✓ · backend build ✓ · ef32bd0d
**Careful:** Look at the auth in `lib/requests/friends.ts` and `lib/requests/feed.ts`, and at the profile rule in `lib/auth/profile-access.ts`: a profile's friends and activity are readable by its owner, a System Admin, or anyone when the profile is public.
**Note:** `createSystemAnnouncement` moved to the server-only `lib/system-announcement.ts`. Onboarding and the first-visit popup now call `createWelcomeAnnouncements`, which posts two fixed cards to the caller only. `giveKudos` now takes just the announcement id and checks it is a friend's completion card. `createPlaylist/Group/DropletAnnouncement` take only an id, need the caller to own the record, and read the name from Strapi. `fetchFriendshipsById` and `fetchFriendshipsByUserIds` are no longer exported. Accepting a friend request needs a request that was sent to the caller.
**Note:** Left as follow-ups (review nits): `sendFriendRequest` doesn't check blocks, `createFriendAnnouncement` doesn't check the droplet was completed, and a double click on kudos can post two cards.
**Note:** The feed and friends request tests deleted earlier on this branch were restored under the new auth checks (feed.test.js, friends.test.js, kudos.test.ts, new system-announcement.test.ts).
**Test on dev:** Sign in, open Settings > Friends and block then unblock a user → it works. Calling `unblockUser` from the browser with another user's id → `forbidden`, and their block list is unchanged.
**Overlaps:** ODY-923 changes the feed type filter in `lib/requests/feed.ts` (`fetchAnnouncements`); this branch touches only the auth around it.
**Suggested reviewer:** AwadBuisir10

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
