---
description: "Learn how to write the Overview, the page students read before they enroll."
---

The Overview is the droplet's own page. To edit it, click **Overview** in the draft editor's sidebar.

The parts below follow the page from top to bottom. The [Pre-publish checks](/docs/checks) read most of them, and each part ends with what the checks look for.

![A draft's Overview page](/docs/03-overview.png)

## Focus area, type, difficulty and tags

A row of chips sits at the top of the page. Click a chip to change it.

- **Focus Area:** Personal, Professional or Technical.
- **Type:** Knowledge or Skill.
- **Difficulty:** "No Difficulty" until you set it. You need one before you publish.
- **Tags:** Click **Add Tag** and search for a tag. If yours doesn't exist, click **Create New Tag**, enter its name and click **Create & Add**. Tag names can include symbols such as parentheses. To remove a tag, click its ×.

_Checks: a difficulty is set, and there's at least one tag._

## Title

To rename the droplet, click the pencil (**Edit title**) beside the title. Renaming also changes the droplet's web address.

## Author(s)

To add a co-author, click **Add author** and search for the person. Co-authors can edit everything you can. You can't remove yourself.

## Description

A short summary of the droplet, up to 500 characters.

_Checks: 50 to 500 characters._

## Overview

A longer summary of what the droplet covers. Use **Set link** to link a word or phrase.

_Checks: 30 to 150 words, and different from the description._

## Learning Objectives

What a student can do after finishing the droplet. Students read them under "By completing this Droplet, you should:".

Enter each objective in **New Learning Objective...** and press Enter. To add several at once, paste a list: each line becomes an objective, Odyssey removes bullets and numbers, and it skips blank lines and duplicates.

![Three learning objectives with the New Learning Objective box below them](/docs/43-objectives.png)

_Checks: at least 3 objectives, each starting with a verb such as Write, Explain, Build or Compare._

## Learn More

Links for students who want to go further. Each link has a **URL** and a **Label**.

_Checks: at least one link, and every link uses https://._

## General Info

- **Prerequisite Droplets:** droplets a student should finish first.
- **Similar Droplets:** droplets on related topics.

You can list only published droplets.

_Checks: every droplet you list is published and not hidden._

## Fun Fact

A fact about your topic, shown on Odyssey's homepage. Claude, Anthropic's AI, writes it from your Overview. Click **Generate Fact**, or **Regenerate Fact** for a new one. You can't type the fact yourself, so write the Overview first.

## Datasets

Data files that students explore in Notebook Code blocks: CSV, JSON or XLSX, up to 25 MB each and 5 per droplet. Students load a dataset from any Notebook Code cell in the droplet, for example with `import pandas as pd`, then `pd.read_csv("scores.csv")`. Learn how to [use datasets](/docs/lessons/code).

_Checks: each file loads and has rows, and each dataset's name appears in at least one code block._

## Next steps

- [Build your lessons](/docs/lessons): Add lessons and write them with blocks.
- [Run the Pre-publish checks](/docs/checks): See what's missing before you submit.
