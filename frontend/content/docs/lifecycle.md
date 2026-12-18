---
description: "Learn the statuses a droplet moves through, from draft to published, and who acts at each step."
---

This page is for creators and reviewers who want to know what happens after a draft is submitted.

## From draft to published

```
Draft ──Submit for review──▶ In review ──Approve & publish──▶ Published
  ▲                           │      │
  └───Withdraw from review────┘      └──Request changes──▶ Changes requested
                                                                  │
               In review ◀────────Resubmit for review─────────────┘

Published ──Edit droplet──▶ Live copy edit ──(the same steps)──▶ Published, updated in place
```

1. **You write a draft.** Only you, your co-authors and reviewers can see it.
2. **You submit it for review.** Editing pauses, and the draft joins the review queue.
3. **A reviewer reads it,** comments on it and scores it.
4. **The reviewer decides.** They approve and publish it, so students can find it, or they request changes, which sends it back to you with their comments.
5. **You make the changes and resubmit.** Each submission starts a new round, and the reviewer picks up where they left off.

## Statuses

The Create page and the top of the draft editor show each droplet's status.

![The Create page with droplets in review, as a live copy edit and published](/docs/35-statuses.png)

| Status            | What it means                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Draft             | Only its authors and reviewers can see it. You can change anything.                                                     |
| In review         | It's waiting for a reviewer. Editing is paused for its authors.                                                         |
| Changes requested | A reviewer sent it back with comments. Make the changes, then resubmit.                                                 |
| Published         | It's live. Students can find it, enroll and earn its badge.                                                             |
| Live copy edit    | A copy of a published droplet that you're changing. Students see the published version until your changes are approved. |

## Roles

| Role            | Can start droplets | Gets their own droplet published by | Reviews other people's droplets |
| --------------- | ------------------ | ----------------------------------- | ------------------------------- |
| Content Creator | Yes                | Review                              | No                              |
| Faculty         | No (voyages only)  | Publishing it directly              | No                              |
| Content Editor  | No                 | Review                              | Yes                             |
| System Admin    | Yes                | Publishing it directly              | Yes                             |

Two rules apply to every role:

- Nobody reviews their own droplet.
- Nobody publishes someone else's droplet without a review.

## Notifications

- **When you submit or resubmit,** the draft appears in the review queue, and reviewers get a message in their Slack channel.
- **When a reviewer requests changes,** each author gets an Activity feed item: "Feedback is ready on "&lt;droplet name>"."
- **When a reviewer publishes,** each author gets: ""&lt;droplet name>" was reviewed and published."

## Next steps

- [Start a draft](/docs/create/start): Name your first droplet and choose its type.
- [Review a droplet](/docs/review): Follow the review from the queue to a decision.
