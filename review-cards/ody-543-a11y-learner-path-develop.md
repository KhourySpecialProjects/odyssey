title: Accessibility fixes on the learner path (ODY-543)
risk: 🟡 test on dev
kind: bug
---
Keyboard and screen reader users lacked a skip link, had more than one main landmark on some pages, and met unlabelled icon buttons, invalid roles and clickable divs; there is now a skip link, one main landmark, labels, valid roles and real buttons or links in the feed, friends, group due dates and header.

**Test on dev:** Press Tab on any page → "Skip to main content" appears and jumps to the content; then check the feed names, friend profile links and group due-date Save and Delete buttons in a screen reader → each has a label.
**Overlaps:** none
**Suggested reviewer:** `AwadBuisir10`
**Note:** Develop's redesign changed some of these files, so I re-applied only what still fits. The completed-droplet dialog was redesigned, so its change is dropped. The feed filter file was removed on develop, so its change and test are dropped too. The draft layout's main area is now a div, because the page layout already has the main landmark.

## Checklist

- [ ] My code follows the code style of this project.
- [ ] I have moved the ticket to "In Review"
- [ ] I have added reviewers to this PR
- [ ] I have updated the documentation accordingly.
- [x] I have added tests to cover my changes.
- [ ] All new and existing tests passed.
- [x] Every new/changed export in a `"use server"` file calls `requireRole`/`withAuth`, or is listed in the auth allowlist with a reason.
