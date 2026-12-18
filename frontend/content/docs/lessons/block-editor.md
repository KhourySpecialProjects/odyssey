---
description: "Learn how to add, move and format blocks, and the typing shortcuts that save time."
---

The block editor is the one we recommend for new lessons. Every paragraph, heading, image or quiz is a block, and you build a lesson by adding blocks one after another. The editor switch calls it **BlockNote**, after the open-source editor it's built on.

![A lesson in the block editor with the block menu open](/docs/04-block-menu.png)

## Add a block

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

## Move and delete blocks

Hover over a block to show its handle on the left.

- **Move:** Drag the handle up or down.
- **Delete:** Click the handle (**Open block menu**), then **Delete**.
- **Color:** Click the handle, then **Colors**, and pick a **Text** or **Background** color.

![The block menu open beside a paragraph's handle, with Delete and Colors](/docs/45-block-handle-menu.png)

## Format text

Select text to open the formatting toolbar:

- **Bold** (Ctrl/⌘+B) and **Italic** (Ctrl/⌘+I).
- **Create link** (Ctrl/⌘+K). Click a link later to **Edit link**, **Remove link** or **Open in new tab**.
- **Align text left**, **Align text center** and **Align text right**.
- **Nest block** (Tab) and **Unnest block** (Shift+Tab), to indent a list item under the one above.
- The block-type menu at the start of the toolbar, to turn the block into a paragraph, heading or list.

For inline code, type the text between backticks, like `` `print()` ``. There's no toolbar button for it.

![Selected text with the formatting toolbar above it](/docs/44-format-toolbar.png)

## Typing shortcuts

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

## Paste

Pasted text keeps its Markdown formatting, so headings, lists, links and bold text come through. Pasting or dropping an image file doesn't add it: use the **Image** block instead.

## When you can't edit

Odyssey saves a lesson about a second and a half after you stop typing. Learn more about [saving](/docs/create/editor). The lesson is read-only when:

- **A co-author is in it:** "&lt;name> is currently editing this lesson. You can view but not edit."
- **The droplet is in review:** "In review. Editing is paused until the reviewer sends it back."
- **Odyssey can't get the lesson's lock:** "Unable to acquire editing lock."

## Next steps

- [Add text, tables and callouts](/docs/lessons/text): Structure a lesson with headings, lists and tables.
- [Add quizzes](/docs/lessons/quizzes): Check understanding as students read.
