# Odyssey docs: layout and copy (draft 3)

Draft for khouryodyssey.org/docs, covering creating and reviewing droplets. It describes the app as it is on develop at `b5e986e6` (2026-12-16).

Draft 2 rewrites the copy in the style of Stripe's docs (docs.stripe.com/get-started/use-cases): verb-first titles, a one-sentence lede, short imperative steps, hub pages made of link cards, and "Next steps" at the end of each guide. The facts are the same as draft 1, except that the docs no longer promise authors they'll see confirmed scores.

Draft 3 adds a **Write lessons** section: both lesson editors, every block, slides, and a block reference. Submitting, badges, feedback, live copies and deleting move to a **Publish** section. There are now 35 pages.

The preview now shows real screenshots for 12 of the 14 slots: 11 taken on the throwaway local stack (`scripts/verify/stack.sh`) with fake users and a sample droplet, and the import preview taken on dev with a test draft, so no student data appears. Taking them turned up issues 20 and 21.

The file has three parts:

1. **Layout:** where the docs live, the page shell, how the copy is written, and the site map.
2. **Page copy:** the words for every page, in site-map order.
3. **Notes for the team:** decisions to make and product issues found while writing. Not for the site.

---

# Part 1: Layout

## Where the docs live

- **Address:** `/docs`, with every page under it (`/docs/create/start` and so on).
- **Sign-in:** recommend public, so people can read before they ask for creator access. Nothing on these pages is private.
- **Entry points:**
  - **Site footer:** add "Docs" beside About Odyssey, What's new and Contributors. (#1670 renamed the Features link to What's new.)
  - **Create page:** a "How creating works" link under the subtitle, to `/docs/create`.
  - **Review page:** a "How reviewing works" link under the subtitle, to `/docs/review`.
  - **Draft editor:** the tour's last step links to `/docs/create`. Optional.
- **App sidebar:** for a signed-in reader, `/docs` should open the app sidebar as the icon rail, as `/admin` and `/settings` do, so the docs nav has room. That means adding `/docs` to the rail routes in `sidebar-mode.ts`.

## The page shell

**Wide screens (1280 px and up)** have three columns:

```
┌────────────────────────────────────────────────────────────────────────┐
│ Site top bar                                                            │
├───────────────┬──────────────────────────────────────┬─────────────────┤
│ DOCS NAV      │ Docs / Create                        │ ON THIS PAGE    │
│               │                                      │ Section one     │
│ Start here    │ Page title (H1)                      │ Section two     │
│ Create        │ One-sentence lede                    │ Section three   │
│ Write lessons │                                      │                 │
│ Pre-publish   │ Body, at most 720 px wide            │                 │
│   checks      │                                      │                 │
│ Publish       │ Next steps                           │                 │
│ Review        │                                      │                 │
│ Reference     │                                      │                 │
│               │ ← Previous page        Next page →   │                 │
│               │ Last updated Dec 16, 2026            │                 │
├───────────────┴──────────────────────────────────────┴─────────────────┤
│ Site footer                                                             │
└────────────────────────────────────────────────────────────────────────┘
```

- **Docs nav (left, 240 px):** the seven section headings from the site map, each with its pages. The current page is highlighted. Sections can be collapsed.
- **Header block:** a breadcrumb, the H1 and a one-sentence lede.
- **On this page (right):** the page's H2s. Clicking one scrolls to it.
- **Bottom of the page:** a "Next steps" list on guides, then Previous and Next links in site-map order, then the last-updated date.

**Tablets (768 to 1279 px):** drop the "On this page" column.

**Phones:** a "Docs menu" button under the top bar opens the nav as a sheet. "On this page" is hidden.

**Later, not v1:** a search box at the top of the docs nav.

## Building blocks

This file marks each building block like this:

| In this file                                           | On the page                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------- |
| **Bold text**                                          | A button or label, spelled exactly as the app shows it              |
| A list of `[Title](/docs/…): One sentence.` items      | Link cards in a grid. Hub pages are built from these                |
| A list under "Next steps"                              | A plain list of links, with a short phrase after each               |
| A numbered list                                        | Steps, with numbered circles. One action per step                   |
| `> One sentence.`                                      | A callout with no label. Used rarely, for things that can lose work |
| `[Screenshot: …]`                                      | An image slot; the text in brackets is its alt text. Capture on dev |
| `[Diagram: …]`                                         | A simple flow diagram                                               |
| A status name: Draft, In review, Changes requested…    | A status chip in the same colours as the app's pills                |
| _Checks: …_ in italics, at the end of an Overview part | A grey line listing what the Pre-publish checks look for            |

## How the copy is written

The copy follows the patterns in Stripe's docs.

- **Titles:** guides start with a verb, in sentence case, in 3 to 8 words: "Start a draft", "Score a draft with AI". Hubs and references use nouns: "Odyssey docs", "Glossary", "Pre-publish check reference".
- **Lede:** one sentence under the title, usually "Learn how to…".
- **Scope:** when a page is for one role, the first sentence says so: "This guide is for System Admins."
- **Before you begin:** a short section when the reader needs a role, a state or a setting first.
- **Steps:** one action per step, as an instruction. "Click" for buttons and links, "Select" for options and choices, "Enter" for typing. Optional steps start with "(Optional)".
- **Labels:** buttons and labels in bold, spelled as the app spells them. Messages the app shows go in quotation marks.
- **Voice:** "you" for the reader, "Odyssey" for the app, and "we" only in "we recommend".
- **Callouts:** rare. One plain sentence, no label, for something that can lose work or surprise the reader.
- **Next steps:** every guide ends with two or three links to what readers usually do next.
- **Avoid:** "simply", "just", "please", exclamation marks and marketing adjectives.

## Site map

The docs nav order, which is also the Previous/Next order:

**Start here**

- `/docs`: Odyssey docs
- `/docs/lifecycle`: How a droplet goes live

**Create**

- `/docs/create`: Create a droplet
- `/docs/create/access`: Get creator access
- `/docs/create/start`: Start a draft
- `/docs/create/editor`: Use the draft editor
- `/docs/create/overview`: Fill in the Overview

**Write lessons**

- `/docs/lessons`: Build your lessons
- `/docs/lessons/block-editor`: Write in the block editor
- `/docs/lessons/text`: Add text, tables and callouts
- `/docs/lessons/media`: Add images, video and math
- `/docs/lessons/quizzes`: Add quizzes
- `/docs/lessons/code`: Add code, notebooks and sandboxes
- `/docs/lessons/slides`: Turn a lesson into slides
- `/docs/lessons/import`: Import a PDF, PowerPoint or Markdown file
- `/docs/lessons/classic`: Use the Classic editor
- `/docs/lessons/blocks`: Block reference

**Pre-publish checks**

- `/docs/checks`: Run the Pre-publish checks
- `/docs/checks/list`: Pre-publish check reference

**Publish**

- `/docs/publish/submit`: Submit for review
- `/docs/publish/badge`: Pick a badge
- `/docs/publish/feedback`: Answer feedback and resubmit
- `/docs/publish/edit-live`: Change a published droplet
- `/docs/publish/delete`: Delete a draft

**Review**

- `/docs/review`: Review a droplet
- `/docs/review/queue`: Find drafts to review
- `/docs/review/read`: Read a draft
- `/docs/review/comment`: Comment on a draft
- `/docs/review/scorecard`: Score a draft
- `/docs/review/score-with-ai`: Score a draft with AI
- `/docs/review/decide`: Approve or request changes
- `/docs/review/rounds`: Answer replies and review later rounds
- `/docs/review/admin`: Configure review settings

**Reference**

- `/docs/whats-new`: What's new
- `/docs/glossary`: Glossary

---

# Part 2: Page copy

---

## /docs: Odyssey docs

**Summary:** Learn how to create droplets on Odyssey, and how reviewers check them before students see them.

### Create droplets

- [Create a droplet](/docs/create): Build a droplet, from an empty draft to a course students can take.
- [Get creator access](/docs/create/access): Request the Content Creator role so you can start droplets.
- [Build your lessons](/docs/lessons): Write lessons with text, images, quizzes, code and slides.

### Review droplets

- [Review a droplet](/docs/review): Read a submitted draft, comment on it, score it and decide.
- [Score a draft with AI](/docs/review/score-with-ai): Get suggested scores, with the passages behind them, to confirm or change.
- [Approve or request changes](/docs/review/decide): Publish a droplet, or send it back to its authors.

### More resources

- [How a droplet goes live](/docs/lifecycle): Review the statuses a droplet moves through, and who acts at each step.
- [Run the Pre-publish checks](/docs/checks): Find empty blocks, broken links and typos before you submit.
- [What's new](/docs/whats-new): See what changed in creating and reviewing since September 2026.

Looking for a term? See the [Glossary](/docs/glossary).

---

## /docs/lifecycle: How a droplet goes live

**Summary:** Learn the statuses a droplet moves through, from draft to published, and who acts at each step.

This page is for creators and reviewers who want to know what happens after a draft is submitted.

### From draft to published

[Diagram: the droplet life cycle]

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

### Statuses

The Create page and the top of the draft editor show each droplet's status.

| Status            | What it means                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Draft             | Only its authors and reviewers can see it. You can change anything.                                                     |
| In review         | It's waiting for a reviewer. Editing is paused for its authors.                                                         |
| Changes requested | A reviewer sent it back with comments. Make the changes, then resubmit.                                                 |
| Published         | It's live. Students can find it, enroll and earn its badge.                                                             |
| Live copy edit    | A copy of a published droplet that you're changing. Students see the published version until your changes are approved. |

### Roles

| Role            | Can start droplets | Gets their own droplet published by | Reviews other people's droplets |
| --------------- | ------------------ | ----------------------------------- | ------------------------------- |
| Content Creator | Yes                | Review                              | No                              |
| Faculty         | No (voyages only)  | Publishing it directly              | No                              |
| Content Editor  | No                 | Review                              | Yes                             |
| System Admin    | Yes                | Publishing it directly              | Yes                             |

Two rules apply to every role:

- Nobody reviews their own droplet.
- Nobody publishes someone else's droplet without a review.

### Notifications

- **When you submit or resubmit,** the draft appears in the review queue, and reviewers get a message in their Slack channel.
- **When a reviewer requests changes,** each author gets an Activity feed item: "Feedback is ready on "<droplet name>"."
- **When a reviewer publishes,** each author gets: ""<droplet name>" was reviewed and published."

### Next steps

- [Start a draft](/docs/create/start): Name your first droplet and choose its type.
- [Review a droplet](/docs/review): Follow the review from the queue to a decision.

---

## /docs/create: Create a droplet

**Summary:** Learn how to build a droplet, from an empty draft to a course students can take.

A droplet is a short course about one topic, made of lessons. Most droplets go through review before students see them. System Admin and Faculty authors publish their own droplets directly.

### Build a droplet

1. [Get creator access](/docs/create/access), if the **Create** menu doesn't offer **New droplet**.
2. [Start a draft](/docs/create/start) with a name and a type.
3. [Fill in the Overview](/docs/create/overview): the description, learning objectives, tags and the rest of what students read first.
4. [Build your lessons](/docs/lessons), or [import a PDF or PowerPoint file](/docs/lessons/import) to start from.
5. [Run the Pre-publish checks](/docs/checks) and fix what they flag.
6. [Submit for review](/docs/publish/submit), and [pick a badge](/docs/publish/badge) when Odyssey asks.
7. [Answer feedback and resubmit](/docs/publish/feedback) until a reviewer publishes the droplet.

To learn your way around the editor first, see [Use the draft editor](/docs/create/editor).

### Change or remove a droplet

- [Change a published droplet](/docs/publish/edit-live): Edit a live droplet without interrupting the students taking it.
- [Delete a draft](/docs/publish/delete): Permanently remove a draft you no longer need.

---

## /docs/create/access: Get creator access

**Summary:** Learn how to request the Content Creator role so you can start droplets.

You need the Content Creator role to start droplets. You request it once, and an admin approves it. Until then, **Create** in the top bar opens the request form.

### Request the role

1. Click **Create** in the top bar.
2. Under **Request Content Creator Role**, answer both questions:
   - **Why do you want to create?**
   - **What are some ideas you have for a droplet?**
3. Click **Submit Request**.

Odyssey shows "Request submitted successfully!". While your request waits, the page says "Your content creation request is pending review." After an admin approves it, **Create** opens the Create page.

> **Request access**, on the sign-in page, is for students who want to use Odyssey. It doesn't give you creator access.

### Next steps

- [Start a draft](/docs/create/start): Name your first droplet and choose its type.
- [Create a droplet](/docs/create): See every step from draft to published.

---

## /docs/create/start: Start a draft

**Summary:** Learn how to find your droplets on the Create page and start a new one.

### Find your droplets

Click **Create** in the top bar. The Create page lists everything you're working on: "Draft, submit and track your droplets, playlists and voyages."

[Screenshot: the Create page with the Droplets tab, status filter and table]

- **Tabs:** **Droplets**, **Playlists** and **Voyages**, each with a count. You see only the tabs your role can use.
- **Table:** **Title**, **Status**, **Contents** (the number of lessons) and **Updated**. When a reviewer requests changes, their note appears under the droplet's title.
- **Status filter:** **All**, **Draft**, **In review**, **Changes requested**, **Live copy** and **Published**.
- **Search and filters:** Search by name, or use **More filters** to filter by visibility, focus area, type and difficulty.
- **Sort:** A–Z, Z–A, Newest, Oldest or Recently Updated, the default.

Click a row to open the droplet. A draft opens in the draft editor. A published droplet opens its live copy if you're changing it, or its public page if you're not.

### Create a draft

1. On the Create page, click **New droplet**.
2. Enter a **Name** of 2 to 100 characters. No other droplet can have the same name.
3. Select a **Type**:
   - **Knowledge:** "A Knowledge Droplet provides a comprehensive overview of a specific topic. While completing it, students will evaluate their grasp on the material by responding to check-in questions throughout."
   - **Skill:** "A Skill Droplet applies student knowledge through guided examples for use in some application. Students will reinforce their understanding through hands-on exposure via guided walkthroughs and DIY activities."
4. Click **Create draft**. The draft editor opens.

You set the focus area, difficulty and tags later, on the [Overview](/docs/create/overview). New droplets start with the Technical focus area.

### If the name is taken

Odyssey compares names without regard to capital letters. If the name is taken, the dialog tells you who has it:

| The name belongs to | The dialog says                                                                    |
| ------------------- | ---------------------------------------------------------------------------------- |
| A published droplet | "A published droplet with this name already exists.", with a link to it            |
| A draft             | "A droplet with this name is in progress. Contact <author> to become a co-author." |
| Any other droplet   | "A droplet with this name already exists. Choose another name."                    |

### Next steps

- [Use the draft editor](/docs/create/editor): Learn what's where and how saving works.
- [Fill in the Overview](/docs/create/overview): Write what students read before they enroll.

---

## /docs/create/editor: Use the draft editor

**Summary:** Learn what's where in the draft editor, how saving works and what happens when a co-author is in the same lesson.

[Screenshot: the draft editor, with the sidebar, the status bar and a lesson]

### The sidebar

From top to bottom:

- **Icon row:**
  - **Back** returns to the Create page.
  - **Generate slide breaks** uses AI to add slide breaks to the open lesson. Learn more about [slides](/docs/lessons/slides).
  - **Preview presentation** shows the droplet as slides.
  - **Replay tour** runs the editor tour again.
  - **Collapse** folds the sidebar away.
- **The droplet's name.**
- **Overview:** the droplet's own page. Learn how to [fill in the Overview](/docs/create/overview).
- **Lessons:** **Import lessons** and **Add lesson**, then your lessons in order.
- **Badge:** the droplet's badge, or **Pick a badge**. Learn how to [pick a badge](/docs/publish/badge).
- **Presentation:** a switch that controls whether students can open the droplet as slides.
- **Pre-publish checks:** automatic checks on your draft. Learn how to [run them](/docs/checks).
- **Preview:** the open lesson, or the droplet, as a student sees it.
- **Submit for review**, or **Publish** if you publish directly.
- **Delete draft.**

### Saving

Odyssey saves a lesson about a second and a half after you stop typing. There's no Save button. The status bar at the top of the page shows the draft's status and whether your work is saved.

| You see               | It means                                                         |
| --------------------- | ---------------------------------------------------------------- |
| **All changes saved** | Everything you've typed is saved.                                |
| **Saving…**           | A save is in progress.                                           |
| **Saved 3:04 PM**     | The last save finished at that time.                             |
| **Couldn't save**     | The last save failed. Click **Retry** before you leave the page. |

> Odyssey doesn't warn you if you leave after a failed save. If you see **Couldn't save**, click **Retry** first.

### Banners

Two banners can appear under the status bar:

- **Changes requested by <reviewer>** shows the reviewer's note and "Make the changes, then resubmit for review." Learn how to [answer feedback](/docs/publish/feedback).
- **Editing a live copy.** says "Students keep seeing the published version until your changes are approved." Learn how to [change a published droplet](/docs/publish/edit-live).

### Co-authors

Only one person can edit a lesson at a time. If a co-author is in the lesson, you see "<name> is currently editing this lesson. You can view but not edit."

You don't need to do anything to get the lesson back. It becomes yours when they leave it, or about a minute after they close their tab, and Odyssey shows "<name> finished editing. You're now editing the latest version."

### Preview and the tour

- **Preview** shows the open lesson as a student sees it, or the droplet's page when you're on the Overview. It waits up to 5 seconds for your latest changes to save first. On a slow connection it may miss your last edits, so open it again in a moment.
- **The tour** runs the first time you open the editor in a browser. To see it again, click **Replay tour** in the sidebar.

### Next steps

- [Fill in the Overview](/docs/create/overview): Write what students read before they enroll.
- [Build your lessons](/docs/lessons): Add lessons and write them with blocks.

---

## /docs/create/overview: Fill in the Overview

**Summary:** Learn how to write the Overview, the page students read before they enroll.

The Overview is the droplet's own page. To edit it, click **Overview** in the draft editor's sidebar.

The parts below follow the page from top to bottom. The [Pre-publish checks](/docs/checks) read most of them, and each part ends with what the checks look for.

[Screenshot: a draft's Overview page]

### Focus area, type, difficulty and tags

A row of chips sits at the top of the page. Click a chip to change it.

- **Focus Area:** Personal, Professional or Technical.
- **Type:** Knowledge or Skill.
- **Difficulty:** "No Difficulty" until you set it. You need one before you publish.
- **Tags:** Click **Add Tag** and search for a tag. If yours doesn't exist, click **Create New Tag**, enter its name and click **Create & Add**. Tag names can include symbols such as parentheses. To remove a tag, click its ×.

_Checks: a difficulty is set, and there's at least one tag._

### Title

To rename the droplet, click the pencil (**Edit title**) beside the title. Renaming also changes the droplet's web address.

### Author(s)

To add a co-author, click **Add author** and search for the person. Co-authors can edit everything you can. You can't remove yourself.

### Description

A short summary of the droplet, up to 500 characters.

_Checks: 50 to 500 characters._

### Overview

A longer summary of what the droplet covers. Use **Set link** to link a word or phrase.

_Checks: 30 to 150 words, and different from the description._

### Learning Objectives

What a student can do after finishing the droplet. Students read them under "By completing this Droplet, you should:".

Enter each objective in **New Learning Objective...** and press Enter. To add several at once, paste a list: each line becomes an objective, Odyssey removes bullets and numbers, and it skips blank lines and duplicates.

_Checks: at least 3 objectives, each starting with a verb such as Write, Explain, Build or Compare._

### Learn More

Links for students who want to go further. Each link has a **URL** and a **Label**.

_Checks: at least one link, and every link uses https://._

### General Info

- **Prerequisite Droplets:** droplets a student should finish first.
- **Similar Droplets:** droplets on related topics.

You can list only published droplets.

_Checks: every droplet you list is published and not hidden._

### Fun Fact

A fact about your topic, shown on Odyssey's homepage. Claude, Anthropic's AI, writes it from your Overview. Click **Generate Fact**, or **Regenerate Fact** for a new one. You can't type the fact yourself, so write the Overview first.

### Datasets

Data files that students explore in Notebook Code blocks: CSV, JSON or XLSX, up to 25 MB each and 5 per droplet. Students load a dataset from any Notebook Code cell in the droplet, for example with `import pandas as pd`, then `pd.read_csv("scores.csv")`. Learn how to [use datasets](/docs/lessons/code).

_Checks: each file loads and has rows, and each dataset's name appears in at least one code block._

### Next steps

- [Build your lessons](/docs/lessons): Add lessons and write them with blocks.
- [Run the Pre-publish checks](/docs/checks): See what's missing before you submit.

---

## /docs/lessons: Build your lessons

**Summary:** Learn how to add lessons to a droplet, put them in order and choose an editor to write them in.

Lessons are the pages of a droplet. Students read them in the order you set. Each lesson is a column of blocks: paragraphs, headings, images, quizzes, code and more.

### Add a lesson

1. In the draft editor's sidebar, next to **Lessons**, click **+** (**Add lesson**).
2. Select **New Lesson**.
3. Enter the lesson's name and press Enter. Odyssey adds the lesson at the end and opens it in the block editor.

(Optional) To reuse a lesson from another droplet, select **Add Existing Lesson** instead. Choose a published droplet and one of its lessons, then click **Duplicate Lesson**. You get your own copy, in the same editor as the original, so your changes don't affect it.

To start from slides or notes, [import a PDF, PowerPoint or Markdown file](/docs/lessons/import).

### Arrange, rename and delete lessons

- **Reorder:** Drag a lesson by its handle in the sidebar.
- **Rename:** Click the pencil (**Edit title**) beside the lesson's title. The lesson's web address stays the same.
- **Change the web address:** Click the link icon beside the title and enter the new address.
- **Delete:** Click the trash icon (**Delete lesson**), then **Delete**. You can't undo this.

### Choose an editor

Odyssey has two lesson editors. New and imported lessons open in the block editor, and we recommend it for all new work. Lessons written before the block editor arrived still open in the Classic editor.

|                                     | Block editor                         | Classic editor                            |
| ----------------------------------- | ------------------------------------ | ----------------------------------------- |
| Add a block                         | Type **/**, or click **+** by a line | Click the round button on the right       |
| Move a block                        | Drag its handle                      | **Move block up** and **Move block down** |
| Tables, Notebook Code, Live Sandbox | Yes                                  | No                                        |
| Runnable code                       | Yes                                  | No                                        |
| Expandable blocks                   | No                                   | Yes                                       |
| Two-column slides                   | Yes                                  | No                                        |
| **Generate slide breaks**           | Yes                                  | No                                        |
| Reviewers comment on whole blocks   | Yes                                  | No, on text only                          |

Students see lessons from both editors the same way. You can switch a lesson's editor only while it's empty. Learn how to [switch editors](/docs/lessons/classic).

### Write your lessons

- [Write in the block editor](/docs/lessons/block-editor): Add, move and format blocks, and use typing shortcuts.
- [Add text, tables and callouts](/docs/lessons/text): Structure a lesson with headings, lists, tables and callouts.
- [Add images, video and math](/docs/lessons/media): Upload images, embed videos and write formulas.
- [Add quizzes](/docs/lessons/quizzes): Check understanding with multiple-choice, true/false and open-ended questions.
- [Add code, notebooks and sandboxes](/docs/lessons/code): Let students read, edit and run code.
- [Turn a lesson into slides](/docs/lessons/slides): Add slide breaks and two-column layouts for presentation mode.
- [Use the Classic editor](/docs/lessons/classic): Edit older lessons, and switch an empty lesson between editors.
- [Block reference](/docs/lessons/blocks): Look up every block and which editor has it.

---

## /docs/lessons/block-editor: Write in the block editor

**Summary:** Learn how to add, move and format blocks, and the typing shortcuts that save time.

The block editor is where you write new lessons. Every paragraph, heading, image or quiz is a block, and you build a lesson by adding blocks one after another. The editor switch calls it **BlockNote**, after the open-source editor it's built on.

[Screenshot: a lesson in the block editor with the block menu open]

### Add a block

- **Type /** on an empty line to open the block menu. Keep typing to filter it, for example “/quiz” or “/code”, then press Enter or click an item.
- **Click +** (**Add block**) beside any line. It opens the same menu, on a new line if the current one isn't empty.
- **Click the space** between two blocks to start a new paragraph there.

An empty line shows "Enter text or type '/' for commands".

| Kind         | Blocks in the menu                                                                                               | Learn more                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Text         | **Heading 1**, **Heading 2**, **Heading 3**, **Numbered List**, **Bullet List**, **Paragraph**, **Table**        | [Add text, tables and callouts](/docs/lessons/text)     |
| Media        | **Image**, **Video**                                                                                             | [Add images, video and math](/docs/lessons/media)       |
| Callouts     | **Warning**, **Question**, **Important**, **Definition**, **More Information**, **Caution**, **Default Callout** | [Add text, tables and callouts](/docs/lessons/text)     |
| Quizzes      | **True/False Quiz**, **Open-Ended Quiz**, **Multiple Choice Quiz**                                               | [Add quizzes](/docs/lessons/quizzes)                    |
| Math         | **LaTeX**                                                                                                        | [Add images, video and math](/docs/lessons/media)       |
| Code         | **Code Block**, **Notebook Code**, **Live Sandbox**                                                              | [Add code, notebooks and sandboxes](/docs/lessons/code) |
| Presentation | **Slide Break**, **Column Break**                                                                                | [Turn a lesson into slides](/docs/lessons/slides)       |

### Move and delete blocks

Hover over a block to show its handle on the left.

- **Move:** Drag the handle up or down.
- **Delete:** Click the handle (**Open block menu**), then **Delete**.

### Format text

Select text to open the formatting toolbar:

- **Bold** (Ctrl/⌘+B) and **Italic** (Ctrl/⌘+I).
- **Create link** (Ctrl/⌘+K). Click a link later to **Edit link**, **Remove link** or **Open in new tab**.
- **Align text left**, **Align text center** and **Align text right**.
- **Nest block** (Tab) and **Unnest block** (Shift+Tab), to indent a list item under the one above.
- The block-type menu at the start of the toolbar, to turn the block into a paragraph, heading or list.

For inline code, type the text between backticks, like `` `print()` ``. There's no toolbar button for it.

### Typing shortcuts

| Type                                                   | You get                                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------- |
| `#`, `##` or `###` and a space, at the start of a line | Heading 1, 2 or 3                                                |
| `-` or `*` and a space                                 | A bullet list                                                    |
| `1.` and a space                                       | A numbered list                                                  |
| `` `text` ``                                           | Inline code                                                      |
| `[text](https://…)`                                    | A link. Only http, https, mailto and tel addresses become links  |
| `$x^2$` in a sentence                                  | Inline math. Learn more about [math](/docs/lessons/media)        |
| `$$…$$` as the whole line                              | A LaTeX block                                                    |
| ` ```python ` on its own line, your code, then ` ``` ` | A Code Block in that language. With no language, it's JavaScript |
| ` ```js code``` ` on one line                          | A one-line Code Block                                            |
| Ctrl/⌘+Alt+1, 2 or 3                                   | Heading 1, 2 or 3                                                |
| Ctrl/⌘+Alt+0                                           | Paragraph                                                        |
| Ctrl/⌘+Shift+7 or 8                                    | Numbered list or bullet list                                     |
| Tab, Shift+Tab                                         | Nest or un-nest a block; in a table, the next or previous cell   |

Code fences understand short language names such as js, ts, py, rb, sh, cs and c++.

### Paste

Pasted text keeps its Markdown formatting, so headings, lists, links and bold text come through. Pasting or dropping an image file doesn't add it: use the **Image** block instead.

### When you can't edit

Odyssey saves a lesson about a second and a half after you stop typing. Learn more about [saving](/docs/create/editor). The lesson is read-only when:

- **A co-author is in it:** "<name> is currently editing this lesson. You can view but not edit."
- **The droplet is in review:** "In review. Editing is paused until the reviewer sends it back."
- **Odyssey can't get the lesson's lock:** "Unable to acquire editing lock."

### Next steps

- [Add text, tables and callouts](/docs/lessons/text): Structure a lesson with headings, lists and tables.
- [Add quizzes](/docs/lessons/quizzes): Check understanding as students read.

---

## /docs/lessons/text: Add text, tables and callouts

**Summary:** Learn how to structure a lesson with headings, lists, tables and callouts.

### Headings and lists

Use **Heading 1**, **Heading 2** and **Heading 3** to break a lesson into sections. Start each lesson with a heading, and don't skip levels: the [Pre-publish checks](/docs/checks) flag lessons with no heading, and a Heading 3 straight after a Heading 1. In presentation mode, headings also become slide titles.

For lists, use **Bullet List** or **Numbered List**. Press Tab to nest an item under the one above, and Shift+Tab to move it back out.

### Add a table

1. Select **Table** from the block menu. A table with 2 rows and 3 columns appears.
2. Click a cell and type. Press Tab to move to the next cell, or Shift+Tab to go back. Tab in the last cell adds a row.
3. To add or remove rows and columns, click the handle on a row or column, then select **Add row above**, **Add row below**, **Add column left**, **Add column right**, **Delete row** or **Delete column**.
4. (Optional) To colour cells, select them and click **Cell background color** in the toolbar. Choose Default, Gray, Brown, Red, Orange, Yellow, Green, Blue, Purple or Pink.

Students see the first row as a header row. You can't merge or split cells.

### Add a callout

Callouts make a point stand out. Each type has its own colour and icon:

| Callout              | Use it to                                                  |
| -------------------- | ---------------------------------------------------------- |
| **Warning**          | Highlight common mistakes or pitfalls to avoid             |
| **Question**         | Pose a thought-provoking question for students to consider |
| **Important**        | Emphasize key concepts or must-know information            |
| **Definition**       | Define a term, concept, or technical vocabulary            |
| **More Information** | Add optional deeper context for curious students           |
| **Caution**          | Warn about something that could cause errors or confusion  |
| **Default Callout**  | General-purpose callout for notes or asides                |

1. Type **/** and the callout's name, for example “/definition”, then press Enter.
2. Type the text. An empty callout shows "Type something...".

To change a callout's type, click its icon and choose from **Callout Type**.

A callout holds one paragraph of text, with no lists or images. The checks flag callouts with more than 5 sentences.

### Next steps

- [Add images, video and math](/docs/lessons/media): Upload images, embed videos and write formulas.
- [Add quizzes](/docs/lessons/quizzes): Check understanding as students read.

---

## /docs/lessons/media: Add images, video and math

**Summary:** Learn how to upload images, embed videos and write formulas in a lesson.

### Add an image

1. Select **Image** from the block menu. The empty block says "Click Edit to add image".
2. Click **Edit**. The **Edit Image** dialog opens.
3. Under **Upload Image**, click **Choose File**. Or paste a link in **Or enter image URL**.
4. Enter a **Caption (optional)**.
5. Check the **Preview**, then click **Save**.

Odyssey shrinks uploads to at most 1 MB and 1,024 pixels on the longest side. Images can't be resized in the lesson.

Add a caption to every image: the [Pre-publish checks](/docs/checks) flag images without one.

Pasting or dropping an image file into the lesson doesn't add it. Use the **Image** block.

### Embed a video

1. Select **Video** from the block menu. The empty block says "Add video".
2. Under **Embed**, paste the video's link in **Enter URL**.
3. Click **Embed video**.

Use a YouTube, Vimeo or Odyssey link: the checks flag videos hosted anywhere else, and videos that are private or missing. Students see YouTube links as an embedded player. You can't upload a video file.

### Write inline math

Type a formula between dollar signs in a sentence, such as `$x^2$`, and it becomes math as you type.

- The opening `$` must be followed by a character, not a space.
- The closing `$` can't be followed by a digit, so prices such as "$5 and $10" stay as text.
- Type `\$` for a dollar sign that's never math.

### Add a formula on its own line

Type `$$…$$` as the whole line, or use the **LaTeX** block:

1. Select **LaTeX** from the block menu. The **Edit LaTeX Formula** dialog opens.
2. Enter the formula in **LaTeX Code**, for example `\frac{a}{b}`.
3. Check the **Preview**. Wrap the formula in `$$…$$` or `\[…\]` to show it on its own line (**Display**), or in `$…$` or `\(…\)` to keep it in the text (**Inline**).
4. Save the formula.

To change it later, click **Edit** on the block. If a formula has an error, the editor shows it as red text, and students would see "LaTeX Error:" and the problem, so fix it before you submit.

### Next steps

- [Add quizzes](/docs/lessons/quizzes): Check understanding as students read.
- [Turn a lesson into slides](/docs/lessons/slides): Lay images and text out side by side.

---

## /docs/lessons/quizzes: Add quizzes

**Summary:** Learn how to check students' understanding with multiple-choice, true/false and open-ended questions.

Quizzes let students test themselves as they read. Each quiz opens with "Test your knowledge and see what you just learned.", and students can try each question as many times as they like.

Question and answer fields take **bold**, _italic_ and inline code.

### Add a multiple-choice question

1. Select **Multiple Choice Quiz** from the block menu. It starts with 2 options, the first marked correct.
2. Under **Question:**, type the question.
3. Under **Answer Options:**, type each option. Click **Add Option** for more, up to 6. To remove one, click its ×; a question keeps at least 2.
4. Tick the checkbox beside every correct option. More than one can be correct.

What students see:

- **One correct option:** "Select one answer", with round buttons.
- **Several correct options:** "Choose multiple answers", with checkboxes. Students must pick exactly the correct set.
- **After Check Answer:** "That's Right!" with **View Answer**, or "Not Quite", what they picked and **Try Again**.

Options appear in the order you wrote them.

### Add a true/false question

1. Select **True/False Quiz** from the block menu.
2. Under **Question:**, type the statement.
3. Under **Correct Answer:**, click **True** or **False**. True is selected at first.

Students answer it like a multiple-choice question with two options.

### Add an open-ended question

1. Select **Open-Ended Quiz** from the block menu.
2. Under **Question:**, type the question.
3. Under **Correct Answer:**, type the answer.

"Student answers will be checked for exact match (case-insensitive, HTML stripped)". Odyssey ignores capital letters, extra spaces and formatting, but every word and character must match. Keep answers short, such as a number, a word or a short phrase, and on one line: paragraphs are run together before they're compared.

Students type in "Type your answer here..." and click **Check Answer**. After 3 wrong tries, they can click **View Correct Answer**.

### Check your quizzes

The editor lets you save a quiz with no correct option or a blank option. The [Pre-publish checks](/docs/checks) flag:

- questions with no text;
- multiple-choice questions with fewer than 2 options, blank or repeated options, or no correct option;
- open-ended questions with no correct answer.

### Next steps

- [Add code, notebooks and sandboxes](/docs/lessons/code): Let students read, edit and run code.
- [Run the Pre-publish checks](/docs/checks): Catch quiz problems before you submit.

---

## /docs/lessons/code: Add code, notebooks and sandboxes

**Summary:** Learn how to show code that students can read, edit and run.

### Choose a block

| Block             | Use it for                                                                          | Where it runs                                           |
| ----------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **Code Block**    | Examples in one of 16 languages, runnable in 14                                     | Python in the browser; other languages on a code runner |
| **Notebook Code** | Python exercises that build on each other, use the droplet's datasets or have tests | In the browser                                          |
| **Live Sandbox**  | Web pages in HTML, CSS and JavaScript, or React, with a live preview                | In the browser                                          |

### Add a Code Block

1. Select **Code Block** from the block menu. It starts as Python, editable and runnable.
2. Choose the language: JavaScript, TypeScript, Python, Java, C++, C, C#, PHP, Ruby, Bash, Go, Rust, Kotlin, Swift, JSON or Plain Text. Languages that can run show **Executable**; JSON and Plain Text can't run.
3. Click the code area ("Click to edit"), type your code, then click **Save**.
4. Choose what students can do:
   - **Editable** ("Learners can edit") or **Locked** ("Read-only").
   - **Runnable** ("Can run code") or **View Only** ("Cannot run code").
5. (Optional) Click **Run Code** to test it. The result appears under **Output:** or **Error:**.

You can also type a code fence to make a Code Block. Learn more about [typing shortcuts](/docs/lessons/block-editor).

Students see the language and a **Runnable** badge. In an editable block, they can change the code, click **Done**, and click **Reset** to get yours back.

### Add Notebook Code

Notebook Code is a Python cell, like one in a Jupyter notebook. Notebook cells share one Python session, so a variable set in one cell is available to the cells after it once the student runs them in order.

1. Select **Notebook Code** from the block menu.
2. Type Python in the cell. It saves when you click away.
3. Choose **Editable** or **View only**.
4. (Optional) Click **Run cell** to test it.

numpy, pandas and matplotlib are ready to use, and other packages install the first time they're imported. matplotlib charts appear under the cell, without `plt.show()`. The first run shows "Initializing Python runtime..." while Python loads.

#### Use datasets

1. Upload the files in the [Overview](/docs/create/overview)'s **Datasets** section: CSV, JSON or XLSX, up to 25 MB each and 5 per droplet.
2. In a cell, import pandas and load a file by its name, for example `import pandas as pd`, then `pd.read_csv("scores.csv")`.

Only Notebook Code can read datasets. The checks flag datasets that no code block uses.

#### Add test cases

1. Click **Test Cases** under the cell.
2. Write Python `assert` statements, one per line, for example `assert total == 42, "total should be 42"`.

When a student clicks **Run Tests**, Odyssey runs their code, then your asserts. It shows "All tests passed", or the first failure, for example "FAIL: total should be 42".

> Students can't see test cases on the page, but they're sent to the student's browser. Don't put anything in them you wouldn't show students.

### Add a Live Sandbox

1. Select **Live Sandbox** from the block menu.
2. Choose a template: **Vanilla JS**, **React** or **React + TypeScript**.
3. Edit the files. To add one, click **Add file**, enter a name that starts with /, such as “/styles.css”, and click **Create**.
4. (Optional) Lock what students shouldn't change: click a file's lock (**Lock /path**), or lock the whole sandbox ("Students can edit — click to lock").

The preview updates as you type. Use **Hide preview**, **Show/Hide file explorer** and **Enter fullscreen** to make room. Students can edit unlocked files, and add and delete files.

Switching templates resets your code ("Switching templates will reset your code. Continue?"), and so does **Reset to template defaults**.

A sandbox holds up to 20 files. File names can be up to 50 characters, start with /, and use only letters, numbers, dots, hyphens, underscores and slashes.

### Limits

- **Python** stops after 30 seconds: "Execution timed out (30s)".
- **Other languages:** code up to 50,000 bytes and 10 runs a minute ("Rate limit exceeded. Try again in a minute."), with a short time limit for each run.
- **No code runner set up:** languages other than Python show "Code execution for this language is currently unavailable."

### Next steps

- [Turn a lesson into slides](/docs/lessons/slides): Lay code and text out side by side.
- [Run the Pre-publish checks](/docs/checks): Catch empty code blocks and unsupported languages.

---

## /docs/lessons/slides: Turn a lesson into slides

**Summary:** Learn how to split lessons into slides so students can view the droplet as a presentation.

Students can open a droplet as a slideshow when its **Presentation** switch is on and its lessons have slide breaks. The presentation starts with a title card, and each slide takes its title from a Heading 1, 2 or 3.

### Before you begin

Turn on **Presentation** in the draft editor's sidebar.

### Add slide breaks

1. Click where a new slide should start.
2. Select **Slide Break** from the block menu. The block shows "New Slide".
3. Repeat for each slide.

### Make a two-column slide

1. On the slide break, set the toggle to **Two Columns** ("Set next slide to two-column layout"). Odyssey adds a **Column Break** halfway through the slide.
2. Drag the **Column Break** to where the right column should start. It shows "Left Column" above it and "Right Column" below.

To go back to one column, set the toggle to **Single Column**. You can also add a **Column Break** from the block menu.

### Fix overflow warnings

- "Slide content may overflow in presentation mode": the slide is too long. Split it with another slide break.
- "Column content may overflow in presentation mode": one column is too long. Move the column break, or shorten the text.
- "Two-column layout is on but no Column Break found — content will auto-split at midpoint": add a **Column Break**, or turn the toggle back to **Single Column**.

### Let AI add slide breaks

1. Open the lesson in the block editor.
2. Click **Generate slide breaks** in the sidebar, then **Format Slides**.

AI adds slide breaks and image layouts to the open lesson. You can use it up to 10 times in each browser. Check the result: you can move or delete its slide breaks like any block.

### Preview the slides

Click **Preview presentation** in the sidebar.

### Next steps

- [Run the Pre-publish checks](/docs/checks): Check the droplet before you submit.
- [Use the Classic editor](/docs/lessons/classic): Add slide breaks to an older lesson.

---

## /docs/lessons/import: Import a PDF, PowerPoint or Markdown file

**Summary:** Learn how to turn lecture slides or notes into lessons.

When you import a PDF or PowerPoint file, AI splits it into lessons, and you review them before Odyssey creates them. A Markdown file becomes one lesson. Imported lessons open in the block editor.

### Import a PDF or PowerPoint file

1. In the sidebar, next to **Lessons**, click **Import lessons**, then **Import from File (PDF/PPTX)**.
2. Drop a .pdf or .pptx file of up to 25 MB into the box, or click the box to choose one.
3. Click **Extract & Split Lessons**. Odyssey reads the text, and AI splits it into lessons.
4. Review the preview: "N lessons detected. Edit titles, reorder, merge, or delete before creating." You can:
   - **Rename** a lesson by editing its title.
   - **Reorder** lessons by dragging them.
   - **Merge** two neighbouring lessons: select both, then click **Merge Selected**.
   - **Edit** a lesson's text with **Edit content**.
   - **Delete** a lesson.
   - (Optional) **Expand** a thin lesson with **Expand content**. AI writes a fuller version. Compare it with the original, then click **Accept expanded** or **Reject**.
   - (Optional) **Rewrite part of a lesson:** while editing, select some text, describe the change (for example, “explain in more detail”) and click **Apply**.
5. Click **Create N Lessons**. Keep the dialog open until it finishes: Odyssey uploads the images, then creates each lesson.

Odyssey adds the new lessons to the end of your droplet, ready to edit.

[Screenshot: the import preview with lessons to rename, merge and expand]

> AI does the splitting. Read every lesson before you submit, because the reviewer will.

### Limits and errors

- **Long files:** Odyssey uses about the first 100,000 characters and warns you.
- **Scanned PDFs** have no text to read, and **password-protected PDFs** can't be opened. Both show an error.
- **Hourly limit:** AI imports are limited per hour. When you reach the limit, you see "Rate limit reached. Try again in N minutes."
- **Partial failure:** If some lessons fail, Odyssey still adds the rest and tells you how many failed.
- **Total failure:** You return to the preview to try again.

### Import a Markdown file

1. In the sidebar, next to **Lessons**, click **Import lessons**, then **Import from Markdown**.
2. Upload a .md file of up to 5 MB, or paste the text.
3. Click **Import Lesson**. Odyssey creates one lesson.

> Code blocks aren't imported. After importing, add them again with **Code Block**.

### Next steps

- [Write in the block editor](/docs/lessons/block-editor): Edit the imported lessons.
- [Run the Pre-publish checks](/docs/checks): Catch what the import missed.

---

## /docs/lessons/classic: Use the Classic editor

**Summary:** Learn how to edit lessons in the Classic editor, and how to switch an empty lesson between editors.

The Classic editor is Odyssey's original lesson editor. Lessons written before the block editor arrived still open in it, and so do copies of them. Students see Classic lessons the same way as block-editor lessons.

### Switch editors

You can switch a lesson's editor only while it's empty.

1. Open the empty lesson. A switch above the content shows **Classic** and **BlockNote**, the block editor.
2. Click the editor you want.

> Switch before you start writing. Switching saves an empty lesson in the new editor, so anything already in the lesson is lost.

Content isn't converted between editors. To move a Classic lesson to the block editor, add a new lesson, copy the content across, then delete the old lesson.

### Add a block

Click the round button on the right edge of the page (**Add Block**), then choose:

- **Text**
- **Expandable**
- **Callout Block**, then its type: Warning, Question, Important, Definition, Information, Caution or Default
- **Video**
- **Multiple Choice Quiz**
- **Open Ended Quiz**
- **True/False Quiz**
- **Slide Break**

Odyssey adds the block at the end of the lesson. An empty lesson says "No Blocks" and "Use the add button to get started!".

### Move and delete blocks

- **Move:** Click **Move block up** or **Move block down** beside the block.
- **Delete:** Click the trash icon (**Delete block**).

> Classic deletes a block, a question or an answer option as soon as you click, with no confirmation.

### Edit text

Text blocks have a toolbar: **Bold**, **Italicize**, **Underline**, **Strikethrough**, **Unordered list**, **Ordered list**, **Link**, **Image**, **Code**, **Heading 1**, **Heading 2** and **Heading 3**. An empty text block shows "Nothing here yet...".

- **Link:** Select text, click **Link**, enter the address and click **Insert**. To remove a link, click inside it, then click **Link**.
- **Image:** Click **Image**, then **Upload or Drag File Here**, then **Upload**. Images are shrunk to about 1 MB. You can't add an image inside a list.
- **Code:** Click **Code** to add a code block with a language picker. Classic code blocks can't run.
- **Math:** Type `$…$` in a text block or a quiz field. There's no math button, and math doesn't work in expandable or callout blocks.

### Edit other blocks

- **Expandable:** a section with a **Title** that students click to open. Only Classic has it.
- **Callout Block:** change the type from the **Callout type** menu. Every type except Default can show an icon; turn it on with the icon toggle.
- **Video:** enter the link in "Enter URL here", then click the check mark to save it. Clicking away without the check mark discards the link. Click the pencil to change it.
- **Multiple Choice Quiz:** each question has **Question** and **Answer Options (choose multiple if applicable)**. Click **Add Answer Option** for more options, and tick every correct one. **Add Question** adds another question to the block.
- **True/False Quiz:** tick **True** or **False**. True is correct at first.
- **Open Ended Quiz:** each question has a **Question** and a **Correct Answer**. Students' answers must match exactly, ignoring capital letters.
- **Slide Break:** a dashed line that starts a new slide.

Classic saves the same way as the block editor, and adding, moving or deleting a block saves at once.

### What Classic can't do

- Tables, runnable code, Notebook Code, Live Sandbox and two-column slides.
- **Generate slide breaks**.
- Whole-block comments: reviewers comment on the text of a Classic lesson only.

### Next steps

- [Build your lessons](/docs/lessons): Compare the two editors.
- [Block reference](/docs/lessons/blocks): See which blocks each editor has.

---

## /docs/lessons/blocks: Block reference

**Summary:** Look up every lesson block, what it's for and which editor has it.

| Block                              | What it's for                                      | Block editor | Classic editor                          | Learn more                                          |
| ---------------------------------- | -------------------------------------------------- | ------------ | --------------------------------------- | --------------------------------------------------- |
| **Paragraph**                      | Body text                                          | Yes          | **Text**                                | [Text, tables and callouts](/docs/lessons/text)     |
| **Heading 1, 2, 3**                | Section titles, and slide titles in presentations  | Yes          | In the Text toolbar                     | [Text, tables and callouts](/docs/lessons/text)     |
| **Bullet List**, **Numbered List** | Lists, nested with Tab                             | Yes          | In the Text toolbar                     | [Text, tables and callouts](/docs/lessons/text)     |
| **Table**                          | Rows and columns, with an optional cell colour     | Yes          | No                                      | [Text, tables and callouts](/docs/lessons/text)     |
| **Callouts**                       | Seven kinds of highlighted note                    | Yes          | **Callout Block**                       | [Text, tables and callouts](/docs/lessons/text)     |
| **Expandable**                     | A titled section students click to open            | No           | Yes                                     | [Classic editor](/docs/lessons/classic)             |
| **Image**                          | Pictures and diagrams, with a caption              | Yes          | In the Text toolbar                     | [Images, video and math](/docs/lessons/media)       |
| **Video**                          | A YouTube, Vimeo or Odyssey video                  | Yes          | Yes                                     | [Images, video and math](/docs/lessons/media)       |
| **LaTeX**                          | A formula on its own line                          | Yes          | `$…$` in text only                      | [Images, video and math](/docs/lessons/media)       |
| **Multiple Choice Quiz**           | 2 to 6 options, one or more correct                | Yes          | Yes                                     | [Quizzes](/docs/lessons/quizzes)                    |
| **True/False Quiz**                | A statement that's true or false                   | Yes          | Yes                                     | [Quizzes](/docs/lessons/quizzes)                    |
| **Open-Ended Quiz**                | A typed answer that must match yours               | Yes          | **Open Ended Quiz**                     | [Quizzes](/docs/lessons/quizzes)                    |
| **Code Block**                     | Code in 16 languages, runnable in 14               | Yes          | **Code** in the Text toolbar, can't run | [Code, notebooks and sandboxes](/docs/lessons/code) |
| **Notebook Code**                  | Python cells with datasets and tests               | Yes          | No                                      | [Code, notebooks and sandboxes](/docs/lessons/code) |
| **Live Sandbox**                   | HTML, CSS and JavaScript, or React, with a preview | Yes          | No                                      | [Code, notebooks and sandboxes](/docs/lessons/code) |
| **Slide Break**                    | Starts a new slide                                 | Yes          | Yes                                     | [Slides](/docs/lessons/slides)                      |
| **Column Break**                   | Splits a slide into two columns                    | Yes          | No                                      | [Slides](/docs/lessons/slides)                      |

---

## /docs/checks: Run the Pre-publish checks

**Summary:** Learn how to find empty blocks, broken links, missing captions and typos before you submit.

The Pre-publish checks are 23 automatic checks that follow fixed rules, with no AI. They don't block anything, and you can submit with flags still open. Reviewers see the same results, so fix or dismiss each flag first.

### Before you begin

Authors, System Admins and Content Editors can open the checks. The checks read what's saved, so wait for **All changes saved** before you run them.

### Run the checks

1. Open the checks:
   - **As a creator,** click **Pre-publish checks** in the draft's sidebar.
   - **As a reviewer,** click **Pre-publish checks** at the bottom of the Scorecard.
2. Click **Run checks**, or **Run again** after the first run. The button reads **Running…** for a few seconds.

Odyssey saves every run. Anyone who opens the page sees the latest results, with who ran them and when, for example "Last run Today, 3:05 PM by Sam Lee".

[Screenshot: the Pre-publish checks page with three columns of checks]

### Read the results

The summary at the top shows "N passed", "N need attention" and "N couldn't check". The checks are grouped in three columns, **Content**, **Structure** and **Media and accessibility**, and each has a status:

| Status              | Means                                                                   |
| ------------------- | ----------------------------------------------------------------------- |
| **Passed**          | Nothing to fix.                                                         |
| **Needs attention** | At least one flag to fix or dismiss.                                    |
| **Couldn't check**  | Something couldn't be reached in time, such as a link. Try again later. |
| **Not run yet**     | The checks haven't run on this draft.                                   |

Click a check to open it. It lists its rules and every flag. Each flag says where it is, for example "Lesson 2 · Loops", and what's wrong.

- **Go to lesson →** opens the lesson at the flagged block and flashes it. Misspelled words stay highlighted until you fix them.
- **Go to droplet page →** opens the Overview at the flagged section.

If you edited the draft after the last run, you see "Edited since the checks last ran. Run them again to see current results." If the checks themselves changed, you see "The checks changed since this run. Run them again to see every result."

### Dismiss a flag

Some flags are fine as they are, such as a name the spelling check doesn't know. Click **Dismiss** on the flag. It turns grey, shows "Dismissed by <name> · <time>" and stops counting against the check. To bring it back, click **Undo**.

- **Dismissals apply to everyone** working on the droplet, including reviewers.
- **A flag comes back** if its message changes, for example from "Sentences average 27 words" to "Sentences average 28 words".
- **During review,** only the reviewer can dismiss flags.

### Limits

- **Runs:** up to 10 an hour.
- **Links:** Each link has 5 seconds to respond. Slow sites, and sites that refuse automated visitors, show as **Couldn't check**.
- **Skipped links:** Private addresses and relative links aren't checked.

### Next steps

- [Pre-publish check reference](/docs/checks/list): See what each check looks for.
- [Submit for review](/docs/publish/submit): Send your draft to a reviewer.

---

## /docs/checks/list: Pre-publish check reference

**Summary:** Review what each of the 23 checks looks for, and the limits it uses.

### Content

| Check                    | Looks for                                                                                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Style**                | Headings that mix sentence case and Title Case. Either style is fine, but not both in one heading. Swear words and slurs.                                      |
| **Quality**              | Empty blocks: text with no text, images or videos with no link, quizzes with no question, code blocks with no code.                                            |
| **Spelling and grammar** | Likely typos. The same word twice in a row ("that that" and "had had" are allowed). Brackets or quotation marks that are opened but never closed.              |
| **Readability**          | Sentences that average more than 25 words in a lesson. Paragraphs or callouts with more than 5 sentences.                                                      |
| **Inclusive language**   | "whitelist", "blacklist", "master/slave", "guys" and "sanity check", with suggestions such as allowlist, blocklist, primary/replica, everyone and quick check. |
| **Lesson titles**        | Lessons with no name, two lessons with the same name, and names over 60 characters.                                                                            |

### Structure

| Check                   | Looks for                                                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Organization**        | Lessons with no heading. Skipped heading levels, such as a Heading 3 straight after a Heading 1. The same paragraph in two lessons.    |
| **Granularity**         | Text blocks over 300 words. Droplets with fewer than 2 or more than 8 lessons.                                                         |
| **Overview**            | An empty Overview, one outside 30 to 150 words, or one identical to the description.                                                   |
| **Learning objectives** | Fewer than 3 objectives, blank or repeated ones, and objectives that don't start with a verb such as Write, Explain, Build or Compare. |
| **Prerequisites**       | Prerequisites or similar droplets that aren't published, or are hidden. A droplet listed as its own prerequisite, or as both kinds.    |
| **Next steps**          | No Learn More links, or links missing a label or an https:// address.                                                                  |
| **Description**         | A description shorter than 50 or longer than 500 characters.                                                                           |
| **Tags and focus area** | No difficulty set, or no tags.                                                                                                         |

### Media and accessibility

| Check                    | Looks for                                                                                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Accessibility**        | Images without a caption. Vague link text such as "click here", "link" or "read more", or a bare web address. Headings over 12 words.                                                                                                     |
| **Images**               | Images that don't load or aren't really images, and images over 2 MB.                                                                                                                                                                     |
| **Videos**               | Videos not on YouTube, Vimeo or Odyssey, and videos that are missing or private.                                                                                                                                                          |
| **Links**                | Links that don't respond within 5 seconds, links without https, and links to test or local sites.                                                                                                                                         |
| **Quizzes**              | Questions with no text. Multiple-choice questions with fewer than 2 options, blank or repeated options, or no correct answer.                                                                                                             |
| **Open-ended questions** | Questions with no question text or no model answer.                                                                                                                                                                                       |
| **Code blocks**          | Code and notebook blocks with no code. Live Sandboxes with no files. Runnable code in a language the runner doesn't support: JavaScript, TypeScript, Python, Java, C, C++, C#, PHP, Ruby, Bash, Go, Rust, Kotlin and Swift are supported. |
| **Datasets**             | Dataset files that don't load or have no rows, and datasets no code block uses.                                                                                                                                                           |
| **Fun fact**             | No fun fact.                                                                                                                                                                                                                              |

### How the spelling check works

The spelling check compares lesson names, headings, paragraphs, lists, callouts, tables, the Overview and the description against an English dictionary and lists of technical and company words. It flags a word only when the word is one letter away from a real word, or two letters for long words.

It skips:

- acronyms and camelCase;
- words with numbers;
- capitalised words in the middle of a sentence, such as names and products;
- words that appear in the droplet's code;
- words you use 3 or more times;
- words with hyphens or apostrophes.

If it flags a word that's correct, dismiss the flag.

### Next steps

- [Run the Pre-publish checks](/docs/checks): Run, read and dismiss the checks.

---

## /docs/publish/submit: Submit for review

**Summary:** Learn how to send your draft to a reviewer, and what you can do while it waits.

When you submit, a reviewer reads your draft, then publishes it or sends it back with comments.

### Before you begin

Make sure that:

- [ ] Every Overview part is filled in, including **Difficulty**.
- [ ] Every lesson has content.
- [ ] You've run the [Pre-publish checks](/docs/checks) and fixed or dismissed each flag.
- [ ] You've read the droplet as a student with **Preview**.

### Submit your draft

1. In the sidebar, click **Submit for review**.
2. If Odyssey asks, [pick a badge](/docs/publish/badge).
3. Click **Confirm**. Odyssey shows "Droplet submitted for review".

The draft joins the review queue, and reviewers are notified.

### While your draft is in review

Editing pauses, so the reviewer reads a version that doesn't change. The Overview says "In review. Editing is paused until the reviewer sends it back."

You can still:

- Use **Preview**.
- Run the **Pre-publish checks**.
- Turn **Presentation** on or off.
- Reply to a reviewer's comments from an earlier round.

### Withdraw from review

To change something before the review ends, click **Withdraw from review**. "The droplet leaves the review queue and you can edit it again. Submit it again when it's ready." Odyssey keeps the comments the reviewer has written so far.

### Publish directly

If you're a System Admin or Faculty author, you see **Publish** instead of **Submit for review**. Enter the droplet's name to confirm. The droplet goes live immediately, and Odyssey takes you to Explore.

### Next steps

- [Answer feedback and resubmit](/docs/publish/feedback): Work through a reviewer's comments.
- [Change a published droplet](/docs/publish/edit-live): Update a droplet after it goes live.

---

## /docs/publish/badge: Pick a badge

**Summary:** Learn how to choose the badge students earn when they finish your droplet.

Every droplet has a badge. Students see it when they finish the droplet, and it then appears on their profile and in the **Badges** tab of their Activity page. Claude designs three options, and you pick one.

### Before you begin

Only the droplet's authors can pick its badge, and not while the droplet is in review.

### Pick a badge

If the droplet has no badge, Odyssey asks you to pick one when you click **Submit for review**, **Publish** or **Publish changes**. To pick one earlier, click **Pick a badge** in the sidebar's **Badge** section.

1. Wait while Odyssey shows "Designing your badges…". When they're ready, it says "Claude designed 3 badges for this droplet. Pick the one you like."
2. Select a badge. (Optional) For three new designs, click **New options**.
3. Click **Pick**. Odyssey continues with your submit or publish.

To stop without submitting, click **Cancel**.

[Screenshot: the Pick a badge dialog with three badge options]

### Limits

- **If the design fails,** Odyssey shows an error with **Continue without a badge**, so you can submit now and add a badge later.
- **Hourly limit:** You can make a limited number of badge designs per hour.
- **Live copies** use the published droplet's badge.

### Next steps

- [Submit for review](/docs/publish/submit): Send your draft to a reviewer.

---

## /docs/publish/feedback: Answer feedback and resubmit

**Summary:** Learn how to read a reviewer's comments, reply to them and send your draft back.

When a reviewer requests changes, their comments appear beside your text.

### Find the feedback

Odyssey tells you in three places:

- **Activity feed:** "Feedback is ready on "<droplet name>"."
- **Create page:** The droplet shows as Changes requested, with the reviewer's note under its name.
- **Draft editor:** A banner says "Changes requested by <reviewer>", with their note and "Make the changes, then resubmit for review."

### Read the comments

In each lesson, the text a reviewer commented on is highlighted, with a numbered tag in the margin. A strip above the lesson counts the comments, for example "3 comments from Sam on this lesson · Round 1 · sent Dec 3".

Click a highlight or its number to read the comment. Highlights follow the text as you edit, so you can keep a comment open while you work.

[Screenshot: a lesson with highlighted comments and an open comment card]

- **On the Overview and in Classic lessons,** switch between **Feedback**, to read comments, and **Edit**, to make changes.
- **Outdated comments:** If you rewrite or delete the text a comment pointed at, the comment moves to a list at the top: "Outdated (N): the text they pointed at has changed." You can still read it and reply.

### Reply to a comment

Enter your reply in the **Reply…** box under a comment and press Enter. You can edit or delete your reply until someone replies after it.

Only the reviewer can resolve their comment, once they're happy with the change, and you can't delete it. Reply to tell them what you changed, or to ask what they meant.

New replies show a dot on the comment's tag, a count in the strip ("N new replies") and a **New** label. Threads refresh every 30 seconds.

### Resubmit

When you're done, click **Resubmit for review**. This starts a new round. Comments the reviewer hasn't resolved carry over, so they can check each one again.

You see the reviewer's comments, note and replies. Any AI suggestions the reviewer used stay private to reviewers.

### Next steps

- [Change a published droplet](/docs/publish/edit-live): Update a droplet after it goes live.
- [How a droplet goes live](/docs/lifecycle): See how rounds fit into the whole review.

---

## /docs/publish/edit-live: Change a published droplet

**Summary:** Learn how to edit a live droplet without interrupting the students taking it.

You change a published droplet in a live copy. Students keep the current version until your changes are approved, and they keep their progress afterwards.

### Before you begin

You need to be one of the droplet's authors, or a System Admin.

### Start a live copy

1. Open the droplet's public page.
2. In its sidebar, click the pencil (**Edit droplet**).
3. Click **Create Draft & Edit**.

Odyssey creates a draft named "[EDIT] <droplet name>", or opens it if you already have one. The draft shows the Live copy edit status and the banner "Editing a live copy. Students keep seeing the published version until your changes are approved."

To find it later, use the **Live copy** filter on the Create page, or click the published droplet's row.

### Publish your changes

Submit the live copy for review like any draft, then answer any feedback. When a reviewer approves it, they see which lessons changed, were added or were removed.

If you're a System Admin or Faculty author, click **Publish changes** instead: "This will replace the published droplet with your draft changes."

Odyssey refuses to publish, and changes nothing, if the copy has no difficulty, no lessons, or a lesson with no content.

### What students see

- **Progress is kept.** Odyssey updates lessons in place, so students keep their progress and lessons keep their web addresses.
- **Removed lessons** are deleted from the droplet.
- **The name** loses its "[EDIT]" prefix.
- **Pre-publish check results** move to the published droplet.

### Next steps

- [Submit for review](/docs/publish/submit): Send the live copy to a reviewer.
- [Answer feedback and resubmit](/docs/publish/feedback): Work through a reviewer's comments.

---

## /docs/publish/delete: Delete a draft

**Summary:** Learn how to permanently delete a draft you no longer need.

### Before you begin

You can delete a draft if you're one of its authors, it isn't in review, and it has never been published. To stop a review instead, use **Withdraw from review**. Published droplets can't be deleted this way.

### Delete the draft

1. Open the draft. At the bottom of the sidebar, click **Delete draft**.
2. Read the warning: "This permanently deletes the draft and all of its lessons. This action cannot be undone."
3. Enter the droplet's name, then click **Confirm**.

Odyssey shows "Draft deleted" and returns you to the Create page. A lesson that another droplet also uses is kept.

### Next steps

- [Start a draft](/docs/create/start): Begin a new droplet.

---

## /docs/review: Review a droplet

**Summary:** Learn how to read a submitted droplet, comment on it, score it and decide whether it goes live.

System Admins and Content Editors review droplets. You never review a droplet you're an author of: on your own droplet, you see the author's view, and someone else reviews it.

### Review a draft

1. [Find a draft to review](/docs/review/queue) on the Review page.
2. [Read every lesson](/docs/review/read). The review bar counts the lessons you've viewed.
3. [Comment](/docs/review/comment) on anything that should change.
4. [Score the draft](/docs/review/scorecard) on the Scorecard. (Optional) [Score with AI](/docs/review/score-with-ai) suggests scores for you to confirm.
5. Look at the [Pre-publish checks](/docs/checks).
6. [Approve & publish, or request changes](/docs/review/decide).
7. [Answer replies and review the next round](/docs/review/rounds).

### More for reviewers

- [Configure review settings](/docs/review/admin): Change what Score with AI is told, the criteria and the monthly budget.
- [How a droplet goes live](/docs/lifecycle): Review the statuses a droplet moves through, and who acts at each step.

---

## /docs/review/queue: Find drafts to review

**Summary:** Learn how to use the Review page to find drafts that are waiting for you.

Click **Review** in the top bar. The Review page lists every draft waiting for review: "Newest submissions first. Read every lesson, then approve to publish or request changes with a comment."

[Screenshot: the Review page with the Submitted for review table]

### Submitted for review

| Column           | Shows                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Draft**        | The droplet's name, its type, focus area and lesson count, and "live copy edit" if it changes a published droplet |
| **Submitted by** | Who submitted it                                                                                                  |
| **Submitted**    | When                                                                                                              |
| **Waiting**      | How long it has waited: "Under a day", "1 day" or "N days"                                                        |
| **Status**       | In review                                                                                                         |

To start reviewing, click a draft's name. When there's nothing to review, the page says "Nothing to review".

### Waiting on you

This section lists droplets you sent back whose authors have replied to your comments. Each row shows who replied, when, and how many threads are waiting for you. Open a droplet to read the replies and answer them. The section is hidden when nothing is waiting.

Odyssey also posts new submissions and resubmissions to the reviewers' Slack channel.

### Next steps

- [Read a draft](/docs/review/read): Read each lesson as a student would.

---

## /docs/review/read: Read a draft

**Summary:** Learn how to read a droplet as a student would, and keep track of the lessons you've opened.

### The review bar

While you review, a bar is pinned to the bottom of the page. It shows:

- who submitted the droplet and how long it has waited;
- **Viewed n of N lessons**;
- **Request changes** and **Approve & publish**.

[Screenshot: the review bar at the bottom of a lesson]

### Lessons to review

The Overview lists every lesson under **Lessons to review**, each marked **Viewed** or **Not viewed yet**. Click **Start reading** to open the first lesson you haven't viewed.

On a live copy, changed lessons are also marked **Changed in this edit**, and removed lessons are listed after "Removed in this edit:".

A lesson counts as viewed once you open it. Your browser keeps the count, and it starts over each round.

### Switch views

The bar at the top of each page switches between three views:

- **Comment** (the default): Select text to comment on it. Learn how to [comment on a draft](/docs/review/comment).
- **Read:** the page as students see it, with larger text and no editing frames. Your unsent comments are hidden; feedback from earlier rounds still shows.
- **Edit:** Fix something yourself, such as a typo, instead of asking the authors. The bar says "You're editing this lesson during its review." Click **Stop editing** to go back to commenting.

Lessons you open from **Lessons to review** open in Read.

### Next steps

- [Comment on a draft](/docs/review/comment): Point at exactly what should change.
- [Score a draft](/docs/review/scorecard): Score each lesson and the whole droplet.

---

## /docs/review/comment: Comment on a draft

**Summary:** Learn how to point at exactly what should change: a spot in a sentence, a few words, a whole block or a whole section.

Your comments are pending until you request changes, and only you can see them: "Only you see it until you request changes."

### Add a comment

In Comment view, a thin caret follows your pointer through the text.

1. Point at what should change, as shown in the table below.
2. Enter your comment in the box: "What should change here?"
3. Press Enter, or click **Comment**. Press Shift+Enter for a new line, or Esc to cancel.

| To comment on             | Do this                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| A spot in the text        | Click between two letters.                                                                     |
| A few words               | Drag across them. A selection can cross blocks.                                                |
| A whole block             | Alt-click (Option-click) the block, or click the bar to its left: "Comment on this paragraph". |
| A section of the Overview | Click the section's heading.                                                                   |

[Screenshot: a reviewer's comment box open on a highlighted phrase]

- **Images, code, quizzes and formulas** take whole-block comments only.
- **Classic lessons** take comments on text only, not on whole blocks.
- **On the Overview,** you can comment on the text of the title, description, overview and learning objectives, or on a whole section from its heading.
- **Limits:** A comment can be up to 5,000 characters, and a selection up to 2,000.

### Comment with the keyboard

Click **Comment with the keyboard**, then:

- Press **Up** and **Down** to choose a block.
- Press **Left** and **Right** to move through its text. Hold **Option** or **Alt** to jump a word.
- Hold **Shift** with **Up** or **Down** to take several blocks.
- Press **Enter** to comment, or **Esc** to leave.

### Manage your comments

Each comment has a numbered tag in the margin. Hover over a tag to highlight its text, or over the text to highlight its tag. Click a tag to open the comment.

- **Edit** or **Delete** your comment until someone replies to it.
- **Resolve** a comment once it's dealt with, or **Reopen** it.

| Looks like             | Means                                          |
| ---------------------- | ---------------------------------------------- |
| Dashed underline       | **Pending:** only you can see it.              |
| Tint with a solid line | **Sent:** the authors can see it and reply.    |
| Dotted grey line       | **Resolved.**                                  |
| In the Outdated list   | The text it pointed at was changed or deleted. |

A strip above each lesson counts its comments, for example "4 comments on this lesson · 2 pending · sent when you request changes".

### Next steps

- [Score a draft](/docs/review/scorecard): Score each lesson and the whole droplet.
- [Approve or request changes](/docs/review/decide): Send your comments to the authors.

---

## /docs/review/scorecard: Score a draft

**Summary:** Learn how to score each lesson, and the droplet as a whole, on the Scorecard.

The Scorecard sits on the right of every page while you review.

[Screenshot: the Scorecard beside a lesson, with lesson cards and the Overall Score]

### What's on the Scorecard

From top to bottom:

- **Overview:** "Description, objectives and details". It isn't scored on its own; it counts toward the Overall Score.
- **Lesson cards:** one per lesson, with its scores, a "To confirm" or "Confirmed" label and its comments. Cards start collapsed and show scores as small circles.
- **Overall Score:** "Questions that need the whole droplet, such as lesson order and objective coverage."

### The five criteria

You score each lesson, and the droplet as a whole, from 1 to 5 on each criterion:

| Criterion       | Asks                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| **Tone**        | Is it written for the learner in a clear, friendly voice?                                            |
| **Style**       | Is it easy to read on screen, with headings, lists, images or code where the content calls for them? |
| **Flow**        | Does it follow one thread, each step leading into the next?                                          |
| **Scaffolding** | Could a learner who has done the prerequisites and the earlier lessons follow it?                    |
| **Quality**     | Does it use Odyssey's blocks (images, code, callouts, quizzes) well for its content?                 |

Typos, broken links and code mistakes don't lower these scores. The Pre-publish checks catch those.

The score key reads **Good 4–5**, **OK 3**, **Needs work 1–2** and **Not scored**.

### Score a lesson

1. Open a lesson's card and click a criterion's circle.
2. Under **Score it yourself**, select a score from 1 to 5. If AI suggested a score, the picker reads **Disagree? Change the score.**
3. When the card's scores are right, click **Confirm scores**. To take a confirmation back, click **Undo**.

Each criterion's detail shows its score ("4 out of 5"), **Why**, and **Points**: the passages that cost points.

### Add a summary note

Under the Overall Score, write anything the authors should know about the droplet as a whole. Your browser keeps the note, and it fills in the comment box when you click **Request changes**.

### Make room

- **Resize:** Drag the Scorecard's edge to make it 384 to 720 pixels wide. Double-click the edge to reset it.
- **Narrow screens:** The Scorecard folds into a thin rail. Click **Open Scorecard** to bring it back.
- **Sidebar dots:** While you review, a dot beside each lesson in the sidebar shows its lowest score.

### Next steps

- [Score a draft with AI](/docs/review/score-with-ai): Get suggested scores to confirm or change.
- [Approve or request changes](/docs/review/decide): Publish the droplet or send it back.

---

## /docs/review/score-with-ai: Score a draft with AI

**Summary:** Learn how to get AI-suggested scores, with the passages behind them, and confirm or change each one.

Score with AI scores every lesson and the whole droplet, and points to the passages behind each score. Its suggestions don't count until you confirm them.

### Run Score with AI

1. In the Scorecard, click **Score with AI**. "It takes a minute or two."
2. Keep reviewing while it runs. The Scorecard shows its progress, for example "3 of 6 done. You can keep reading while it runs."
3. When it's done, check each suggestion, change any you disagree with and click **Confirm scores**.

**Run again** replaces only the suggestions you haven't confirmed.

### Use the findings

For each score, AI lists the passages that cost points. For each passage, you can click:

- **Show in lesson** to jump to the passage and highlight it.
- **Add as comment** to turn it into your own comment. The comment starts from the AI's reason, and you can edit it before you post it.
- **Not an issue** to hide it. **Undo** brings it back.

[Screenshot: a criterion's findings with Show in lesson, Add as comment and Not an issue]

Authors never see AI suggestions or findings. They see only the comments you send.

### Limits

Score with AI has a monthly budget across all reviews, and a limit per run.

- **Monthly budget used up:** "This month's Score with AI budget is used up. It resets on <date>."
- **Run limit reached:** The run stops and lists what wasn't scored. Score those yourself.
- **Too many runs:** "You've used Score with AI too often. Try again later."

### Next steps

- [Approve or request changes](/docs/review/decide): Publish the droplet or send it back.

---

## /docs/review/decide: Approve or request changes

**Summary:** Learn how to publish a droplet, or send it back to its authors, from the review bar.

### Request changes

Request changes when something needs to change before students see the droplet.

1. In the review bar, click **Request changes**.
2. Write a **Comment for the authors**. It's required, can be up to 5,000 characters, and starts with your summary note.
3. Click **Request changes**.

Odyssey sends your pending comments, notifies each author and returns you to the Review page. Their replies appear under **Waiting on you**.

### Approve & publish

Approve when the droplet is ready for students. Before you can approve, confirm the Overall Score for every criterion.

1. In the review bar, click **Approve & publish**.
2. Check what goes live:
   - **A new droplet:** "N lessons go live."
   - **A live copy:** the lessons it **Changed**, **Added** and **Removed**.
3. If you haven't opened every lesson, the dialog warns you: "You've viewed n of N lessons."
4. Click **Approve & publish**.

The droplet goes live, Odyssey notifies the authors, and you go to the droplet's page.

[Screenshot: the Approve and publish dialog listing what goes live]

### Next steps

- [Answer replies and review later rounds](/docs/review/rounds): Pick up where you left off when the authors resubmit.

---

## /docs/review/rounds: Answer replies and review later rounds

**Summary:** Learn how replies, resubmissions and carried-over comments work when a review takes more than one round.

### Answer replies

After you request changes, authors can reply to each comment. Threads read like a chat, with your replies on one side and theirs on the other. To answer, enter your reply in **Reply…** and press Enter.

- **Edit or delete your reply** until someone replies after it.
- **Resolve a comment** to close its thread: "Resolved · replies are closed".
- **New replies** show a dot on the comment's tag and a **New** label. The Review page lists droplets with replies waiting for you under **Waiting on you**.

### Review the next round

When the authors resubmit, the droplet returns to the queue as a new round.

- **Carried comments:** Every comment you didn't resolve comes back, marked "Pending · carried from round 1". Resolve the ones that are fixed; the rest go back with your next decision.
- **Viewed lessons:** Your count starts over.

### If the authors withdraw

The droplet leaves the queue, and your comments so far are kept. When the authors resubmit, you pick up where you left off.

### Next steps

- [Find drafts to review](/docs/review/queue): Go back to the Review page.

---

## /docs/review/admin: Configure review settings

**Summary:** Learn how to change what Score with AI is told, the review criteria and how much Score with AI can spend.

This guide is for System Admins.

### Edit the Scorecard prompts

1. Go to **Admin**, then **Scorecard Prompts**. The page says "What Score with AI is told when it grades a droplet. Changes apply to the next run."
2. Edit the fields:
   - **Instructions:** up to 6,000 characters.
   - **Lesson scope:** up to 1,500 characters.
   - **Overall scope:** up to 1,500 characters.
3. (Optional) Click **Preview prompt** to read the whole prompt for a lesson or for the Overall Score.
4. Save your changes. The page shows "Last saved by <name> on <date>."

Each field shows whether it's **Custom** or **Default**. To go back to the default, click **Reset to default**.

### Change the criteria and spending limits

In the Strapi admin:

- **Review Criterion:** Rename, reword or reorder the criteria. To retire a criterion, turn off **active**; you can't delete criteria. Score with AI reads each criterion's descriptions. Reviewers don't see them.
- **AI Scoring Settings:** Set the monthly cap, the cap per run and model prices. A monthly cap of 0 turns Score with AI off.

### Next steps

- [Score a draft with AI](/docs/review/score-with-ai): See what reviewers get from these settings.

---

## /docs/whats-new: What's new

**Summary:** See what changed in creating and reviewing droplets since September 2026, newest first.

### December 2026

**Creating**

- **The Create page is a table,** with status filters for Draft, In review, Changes requested, Live copy and Published. Every row opens its draft.
- **New droplet** opens a short dialog that asks for a name and a type. If the name is taken, it says who has it.
- **The draft editor shows whether your work is saved,** with **Retry** if a save fails. Banners show when changes are requested and when you're editing a live copy.
- **Pick a badge** designed by Claude when you submit or publish.
- **Delete your own draft** from the editor, after entering its name to confirm.
- **Delete buttons show progress** and can't be clicked twice.
- **Math:** `$x$` makes inline math, while prices like "$5" stay as text.
- **Preview** waits for your latest edits.
- **Import from File** can't be closed while lessons are being created, and a failed import returns to the preview.

**Reviewing**

- **The review bar** shows **Viewed n of N lessons** and keeps **Request changes** and **Approve & publish** in reach.
- **Read view** shows a lesson as students see it, and the Overview lists **Lessons to review**.
- **Approve & publish** shows exactly what goes live and warns about lessons you haven't viewed. **Request changes** needs a comment.
- **Nobody can approve their own droplet.**
- **The review queue is a table,** newest first, with who submitted each draft and how long it has waited. **Waiting on you** uses the same table.
- **Replies replace "Mark addressed".**
- **Feedback and publishing appear in authors' Activity feeds,** and new submissions are posted to Slack.

**Pre-publish checks**

- **The spelling check** no longer uses AI.
- **"Edited since the checks last ran"** appears only when the content really changed.
- **Repeated-paragraph flags** say which paragraph.

### November 2026

**Creating**

- **Paste a list of learning objectives** to add them all at once.
- **Tag names can include symbols,** such as parentheses.

**Reviewing**

- **Authors can reply to a reviewer's comments,** and reviewers can reply back, in chat-style threads with new-reply markers.
- **Waiting on you** lists droplets whose authors replied.
- **Scorecard:** Lesson cards start collapsed, with scores as small circles. The panel can be resized, and it no longer covers comment tags.
- **System Admins can edit the Score with AI prompts.**
- **Score with AI is calibrated** against reviewers' own scores, so it's less strict.
- **New names:** the Reviewer Transcript is now the **Scorecard**, the Final Overview Scan is now **Pre-publish checks**, and Transgressions are now **Points**.

**Pre-publish checks**

- **Launched:** 23 checks across content, structure, and media and accessibility.
- **Dismiss a flag** for everyone, with **Undo**.
- **Go to lesson** opens the lesson at the flagged block, with misspelled words highlighted.
- **Title Case headings** are no longer flagged.

### October 2026

**Creating**

- **Publishing changes to a live droplet keeps students' progress.** Lessons are updated in place instead of being replaced.
- **Drafts are paused while in review,** and **Withdraw from review** gives you the draft back.
- **Authors see a reviewer's comments beside the text they're editing,** and the comments follow the text as it changes.
- **Links show in the lesson editor.**
- **Older droplets with no difficulty** can be edited again.

**Reviewing**

- **Reviewers comment right in the text:** a spot, some words, a whole block or a whole Overview section.
- **The Scorecard** (then called the Reviewer Transcript) scores every lesson and the whole droplet on five criteria.
- **Score with AI** suggests scores with the passages behind them, within monthly and per-run spending limits.
- **Unresolved comments carry over** into the next round.

### September 2026

- **The draft editor loads faster.** It fetches less, and loads the code editor, spreadsheet, PDF and image tools only when needed.

---

## /docs/glossary: Glossary

**Summary:** Look up the terms Odyssey uses for creating and reviewing droplets.

| Term                   | Meaning                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------- |
| **Droplet**            | A short course about one topic, made of lessons.                                      |
| **Lesson**             | One page of a droplet.                                                                |
| **Block**              | One piece of a lesson: a paragraph, image, quiz, code cell and so on.                 |
| **Block editor**       | The lesson editor for new lessons, built on BlockNote. Type / to add a block.         |
| **Block menu**         | The list of blocks that opens when you type / or click + in the block editor.         |
| **Classic editor**     | Odyssey's original lesson editor, used by older lessons.                              |
| **Overview**           | A droplet's own page: description, learning objectives, tags and more.                |
| **Draft**              | A droplet that isn't published yet. Only its authors and reviewers can see it.        |
| **Live copy**          | A draft copy of a published droplet, named "[EDIT] …", for making changes.            |
| **Author**             | Someone who can edit a droplet. A droplet can have several.                           |
| **Reviewer**           | A System Admin or Content Editor who reviews other people's droplets.                 |
| **Round**              | One submission for review. Resubmitting starts the next round.                        |
| **Comment**            | A reviewer's note on part of a droplet. Pending until sent; resolved when dealt with. |
| **Outdated comment**   | A comment whose text was changed or deleted.                                          |
| **Scorecard**          | The reviewer's panel for scoring lessons and the whole droplet.                       |
| **Criterion**          | One thing a droplet is scored on: Tone, Style, Flow, Scaffolding or Quality.          |
| **Overall Score**      | The scores for the droplet as a whole. Needed before publishing.                      |
| **Point**              | A passage that cost points on a criterion.                                            |
| **Score with AI**      | AI that suggests scores and points for a reviewer to confirm.                         |
| **Pre-publish checks** | 23 automatic checks run on a draft before review.                                     |
| **Flag**               | One problem a check found.                                                            |
| **Badge**              | The emblem students earn by finishing a droplet.                                      |
| **Notebook Code**      | A Python cell students run in the browser; the only block that can use datasets.      |
| **Slide break**        | A block that starts a new slide when the droplet is shown as a presentation.          |

---

# Part 3: Notes for the team (not for the site)

## Decisions to make

1. **Public or signed-in?** I wrote the docs to be public. If they're signed-in only, drop the "Request access" note on `/docs/create/access`.
2. **Is the badge picker on in production?** Picking a badge needs `ENABLE_BADGE_AI=true` on the server. If it's off, `/docs/publish/badge` should go, along with its mentions on the submit and What's new pages.
3. **Slack:** the docs say reviewers get Slack messages. That's true only where `SLACK_WEBHOOK_URL` is set. Keep it, or drop it as internal?
4. **What's new:** the app now has its own What's new page at `/features` ("What's new in Odyssey V3", #1670, on develop at `69031903`), linked from the footer. It already covers review and publishing, the Pre-publish checks and creating droplets. Recommend dropping `/docs/whats-new` and linking to `/features` from the docs home instead, so the two can't drift apart. If we keep it, should it start in September, as written, or cover only the V3 release?
5. **Left out on purpose:** playlists, voyages, Mentor and everything students do. Say if any of these belong in v1.
6. **"Click" or "Select"?** Draft 2 follows Stripe and says "click" for buttons. Odyssey also runs on phones, where people tap, and "select" works for every device. Switching back is a find-and-replace.

## Product issues found while writing

These make the docs wrong or awkward until they're fixed. Most important first; 17 to 19 came from the Write lessons research, and 20 and 21 from taking the screenshots.

1. **Approve's disabled reason is invisible.** "Approve & publish" is disabled until the Overall Score is confirmed, but the reason exists only for screen readers (`review-bar.tsx:50`). The docs explain it, but the UI should show it too.
2. **Request changes may fail with no comments or scores.** A reviewer who neither commented nor scored has no review yet, so sending probably fails with "There is no review of yours for this round." (`review-workflow.ts:240-247`). It needs testing on dev.
3. **A live copy loses some changes.** It doesn't copy, or write back on publish, the fun fact, datasets, authors or the Presentation switch, so editing those in a live copy changes nothing. The docs don't mention it; it looks like a bug.
4. **Authors are promised scores they can't see.** The Request changes dialog says the draft goes back "with your comments and confirmed scores", but no author screen shows scores. Either show them (ODY-857) or change the wording. The docs no longer quote that line, and they say authors see only the comments.
5. **Imports drop code blocks.** Markdown import tells users to add code blocks by hand, and the parser's code blocks are dropped by the editor. ODY-753 is Done in Linear, but no fix is on develop. The docs say code blocks aren't imported.
6. **The tour is out of date.**
   - Step 3 says auto-format "can only be used once per droplet", but it allows 10, counted per browser.
   - Step 2 says "Back to My Content", but the page is called Create.
   - It skips Pre-publish checks, Badge and Delete.
7. **The submit dialog says "a Content Editor".** System Admins review too.
8. **Faculty is inconsistent.**
   - The Create menu offers Faculty "New droplet" and "New playlist", but both pages are not-found for them.
   - The checks allow Faculty, but the draft layout 404s non-author Faculty.
   - The docs say Faculty start voyages only.
9. **Names don't match across screens.**
   - The filter says "Live copy"; the pill says "Live copy edit".
   - The Overview's "Learn More" is "Next Steps" when frozen, and "Prerequisite Droplets" is "Recommended Background".
   - The "Similar Droplets" search says "Postrequisites".
   - The check is titled "Tags and focus area" but checks difficulty and tags, and its flags say "Tags and difficulty".
10. **The ODY-877 info icons are gone.** The New droplet dialog shows the type descriptions as text and no longer asks for a focus area.
11. **Viewed lessons are per browser.** "Viewed n of N" lives in localStorage, so it resets on another computer.
12. **The round counts up after a withdraw.** Withdraw, then submit, makes round 2 although no feedback was sent.
13. **Small copy fixes:**
    - "The droplet has 1 lessons" and "There are 1 learning objectives" in the check messages.
    - Any failed Overview save says "A droplet with a similar title is in progress or already exists."
    - "Generate Fact" with an empty Overview may save "No Overview" as the fact.
14. **A picked badge can't be changed.** Once a droplet has a badge, the sidebar shows it, with no way to pick again.
15. **Dead code:** the sidebar's `ScoreWithAiButton` can never render, and `block-toolbar.tsx`, `add-existing-lesson.tsx`, `metadata/delete-droplet.tsx` and `components/draft/dataset/*` are unused.
16. **The architecture docs are out of date.**

    - `frontend-architecture.md` still puts Publish and Send feedback in the Scorecard footer, with a type-the-name step.
    - It still says Read mode shows no comments.
    - It still says check flags don't scroll to the block.

17. **Switching editors can wipe a new lesson.** The Classic/BlockNote switch shows only on an empty lesson, but the check reads state that block-editor typing doesn't update. In a brand-new lesson the switch may stay visible after you type, and clicking **Classic** saves an empty lesson (`lesson-renderer.tsx:282, 468-478, 1196-1224`). Found by reading the code. On the local stack the switch did stay visible while typing in the block editor, until the page reloaded; clicking **Classic** wasn't tried. Test it on dev. The docs tell authors to switch before they write.
18. **Block-editor image captions are never published.** The image block saves `caption`, but publishing reads `props.name` for the alt text (`convert-blocks.ts:479-489`). Students see no caption, and screen readers get empty alt text, although the Pre-publish check says "The caption is used as the image's alt text for screen readers". The docs ask for captions without promising what they do.
19. **Two block-editor inputs go nowhere.**

    - Typing `[ ] ` probably still makes a check list: the schema removes "checklistItem", but BlockNote calls it "checkListItem" (`schema.ts:28`). Publishing drops check lists (`convert-blocks.ts:673`).
    - Pasting or dropping an image file inserts nothing, because no upload handler is set. The docs tell authors to use the Image block.

20. **New lessons may open in Classic.** On the local stack at `b5e986e6`, both lessons added with **New Lesson** saved `blocksVersion: "v1"` and opened in the Classic editor, with the switch on **Classic**. `lesson-renderer.tsx:482-500` is meant to move a new, empty lesson to the block editor, and `addLesson` sets "v2" only when blocks are passed (`lesson.ts:323-326`). The docs say new lessons open in the block editor. Seen again on 2026-12-18 at `880b933f3`: a new lesson opened in Classic with the switch above it. The docs now say "click **BlockNote** first" (lessons, block editor, Classic and glossary pages). If this gets fixed, change them back.
21. **Badges depend on a flag.** The badge step before submitting, and the sidebar's **Pick a badge**, appear only when `ENABLE_BADGE_AI` is on (`use-badge-gate.tsx:6-32`). It's off on the local stack and on dev (checked on 2026-12-16: no Badge section in the draft sidebar), and submitting went straight to the confirm dialog. Generating options also needs `ANTHROPIC_API_KEY` (`badge-options.ts:218-223`). The docs say every droplet has a badge; confirm the flag is on in production, or say in the docs that badges may not be offered.
22. **Two inline formulas in one paragraph freeze the block editor.** On the local stack, a lesson whose paragraph held two `inlineLatex` spans hung the tab at full CPU when opened in the draft editor; one span per paragraph opened fine, and the student view rendered both. Reproduce it on dev before fixing.
23. **Inline math wraps inside its chip.** In the block editor, an inline formula with an operator, such as `n-1`, broke across two lines inside its chip ("n −" above, "1" below).
24. **The badge error keeps the success line.** When badge design fails, the dialog still says "Claude designed 3 badges for this droplet. Pick the one you like." above "We couldn't make badges right now."
25. **The reviewer's comment numbers can hide under the Scorecard.** At 1440 px with the Scorecard open, the number tag beside a highlighted comment sat under the Scorecard's edge. Seen once on the local stack.
26. **The Image and LaTeX Edit dialogs close at once.** On the local stack at `880b933f3`, clicking **Edit** on an Image or LaTeX block adds the dialog and removes it about 16 ms later, so you can't add an image or change a formula. It happens in lessons with and without inline math. The Radix group bump (#1657) and the tiptap bump (#1656), both merged on 2026-12-14, are the first things to check. Confirm on dev. Until it's fixed, the media page keeps one screenshot, since the Edit Image dialog can't be shown.
27. **Adding an image opens a second, unrelated panel.** Choosing **Image** from the / menu also opens BlockNote's own file panel ("Embed", "Enter URL", "Embed image"), floating over the next paragraph. The / menu also calls the block a "Resizable image with caption", but images can't be resized.
28. **Some controls have no names for screen readers.** The draft sidebar's icon buttons (presentation, tour, collapse) are named only in tooltips, so a screen reader announces just "link" or "button". The submit confirmation ("Are you sure you want to submit this droplet for review?") is a plain overlay, not a dialog, so it isn't announced either.
29. **Hand scores are labelled as AI suggestions.** After a reviewer picks a score by hand, the lesson card says "Suggested by AI. Check them, then confirm." and the picker reads "Disagree? Change the score." Seen on the local stack, with no Anthropic key, so no AI ran.
30. **"Continue without a badge" doesn't continue.** With `ENABLE_BADGE_AI` on and badge design failing, the button closes the dialog and leaves the draft unsubmitted; you have to click **Submit for review** again to reach the confirmation.

## Screenshots

Every docs page has at least one screenshot, and 16 have two or three: 51 in all, in `frontend/public/docs/`, taken at 1440 px wide in light mode. Their sizes are in `DOCS_IMAGES` (`frontend/lib/docs/site-map.ts`).

- 39–55 (2026-12-18) add a second shot to the pages with a dialog, a state or a flow worth seeing. 39, 40 and 41 are crops of full-page shots from 2026-12-17.
- 05, the import preview, is from dev: a five-page sample PDF imported into a test draft, which was deleted afterwards.
- The rest are from the throwaway local stack, with fake users (Verify Creator, Verify Editor, Verify Learner, Verify Admin) and sample droplets: "Python Lists and Loops" as the draft, and "Intro to Git", "Read a Stack Trace" and "Big-O in Ten Minutes" as published droplets.

Two show a stand-in, because the real view needs an Anthropic key, which the local stack doesn't have:

- 07 shows the sidebar's **Badge** section, not the Pick a badge dialog with three options.
- 13 shows the Scorecard with **Score with AI**, not a criterion's findings.

Retake both on dev once `ENABLE_BADGE_AI` is on there (issue 21). Take 07 before submitting, because a draft in review can't pick a badge. Take 13 on the submitted draft, from a second account that reviews it.

Still to do for all of them: a second set at phone width for the Create page, the review bar and the checks page.
