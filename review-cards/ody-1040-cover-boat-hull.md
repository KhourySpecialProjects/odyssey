title: Explore covers: the boat has its hull and sails a dotted route (ODY-1040)
risk: 🟡 test on dev
kind: bug
---

The Explore droplet cover boat now draws its hull as well as its two sails, and the route is one dotted line at every progress instead of a solid stretch behind the boat.

**Test on dev:** Open /explore signed in, enrolled in a droplet with 0 lessons done: the boat shows sails and hull, the route is dotted all the way, no solid line behind the boat.

**Overlaps:** none expected (Explore cover files only).

**Suggested reviewer:** Awad

_Checklist_

- [x] added tests
- [x] 'use server' exports checked (no use-server files changed)
