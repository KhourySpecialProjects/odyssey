---
description: "Review what each of the 23 checks looks for, and the limits it uses."
---

![The Learning objectives check opened, with two flags to fix or dismiss](/docs/29-check-flags.png)

## Content

| Check                    | Looks for                                                                                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Style**                | Headings that mix sentence case and Title Case. Either style is fine, but not both in one heading. Swear words and slurs.                                      |
| **Quality**              | Empty blocks: text with no text, images or videos with no link, quizzes with no question, code blocks with no code.                                            |
| **Spelling and grammar** | Likely typos. The same word twice in a row ("that that" and "had had" are allowed). Brackets or quotation marks that are opened but never closed.              |
| **Readability**          | Sentences that average more than 25 words in a lesson. Paragraphs or callouts with more than 5 sentences.                                                      |
| **Inclusive language**   | "whitelist", "blacklist", "master/slave", "guys" and "sanity check", with suggestions such as allowlist, blocklist, primary/replica, everyone and quick check. |
| **Lesson titles**        | Lessons with no name, two lessons with the same name, and names over 60 characters.                                                                            |

## Structure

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

## Media and accessibility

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

## How the spelling check works

The spelling check compares lesson names, headings, paragraphs, lists, callouts, tables, the Overview and the description against an English dictionary and lists of technical and company words. It flags a word only when the word is one letter away from a real word, or two letters for long words.

It skips:

- acronyms and camelCase;
- words with numbers;
- capitalised words in the middle of a sentence, such as names and products;
- words that appear in the droplet's code;
- words you use 3 or more times;
- words with hyphens or apostrophes.

If it flags a word that's correct, dismiss the flag.

## Next steps

- [Run the Pre-publish checks](/docs/checks): Run, read and dismiss the checks.
