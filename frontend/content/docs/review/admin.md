---
description: "Learn how to change what Score with AI is told, the review criteria and how much Score with AI can spend."
---

This guide is for System Admins.

## Edit the Scorecard prompts

1. Go to **Admin**, then **Scorecard Prompts**. The page says "What Score with AI is told when it grades a droplet. Changes apply to the next run."
2. Edit the fields:
   - **Instructions:** up to 6,000 characters.
   - **Lesson scope:** up to 1,500 characters.
   - **Overall scope:** up to 1,500 characters.
3. (Optional) Click **Preview prompt** to read the whole prompt for a lesson or for the Overall Score.
4. Save your changes. The page shows "Last saved by &lt;name> on &lt;date>."

Each field shows whether it's **Custom** or **Default**. To go back to the default, click **Reset to default**.

![The Scorecard Prompts page with the Instructions field](/docs/34-scorecard-prompts.png)

## Change the criteria and spending limits

In the Strapi admin:

- **Review Criterion:** Rename, reword or reorder the criteria. To retire a criterion, turn off **active**; you can't delete criteria. Score with AI reads each criterion's descriptions. Reviewers don't see them.
- **AI Scoring Settings:** Set the monthly cap, the cap per run and model prices. A monthly cap of 0 turns Score with AI off.

## Next steps

- [Score a draft with AI](/docs/review/score-with-ai): See what reviewers get from these settings.
