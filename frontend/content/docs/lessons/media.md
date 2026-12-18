---
description: "Learn how to upload images, embed videos and write formulas in a lesson."
---

## Add an image

1. Select **Image** from the block menu. The empty block says "Click Edit to add image".
2. Click **Edit**. The **Edit Image** dialog opens.
3. Under **Upload Image**, click **Choose File**. Or paste a link in **Or enter image URL**.
4. Enter a **Caption (optional)**.
5. Check the **Preview**, then click **Save**.

Odyssey shrinks uploads to at most 1 MB and 1,024 pixels on the longest side. Images can't be resized in the lesson.

Add a caption to every image: the [Pre-publish checks](/docs/checks) flag images without one.

Pasting or dropping an image file into the lesson doesn't add it. Use the **Image** block.

## Embed a video

1. Select **Video** from the block menu. The empty block says "Add video".
2. Under **Embed**, paste the video's link in **Enter URL**.
3. Click **Embed video**.

Use a YouTube, Vimeo or Odyssey link: the checks flag videos hosted anywhere else, and videos that are private or missing. Students see YouTube links as an embedded player. You can't upload a video file.

## Write inline math

Type a formula between dollar signs in a sentence, such as `$x^2$`, and it becomes math as you type.

- The opening `$` must be followed by a character, not a space.
- The closing `$` can't be followed by a digit, so prices such as "$5 and $10" stay as text.
- Type `\$` for a dollar sign that's never math.

## Add a formula on its own line

Type `$$…$$` as the whole line, or use the **LaTeX** block:

1. Select **LaTeX** from the block menu. The **Edit LaTeX Formula** dialog opens.
2. Enter the formula in **LaTeX Code**, for example `\frac{a}{b}`.
3. Check the **Preview**. Wrap the formula in `$$…$$` or `\[…\]` to show it on its own line (**Display**), or in `$…$` or `\(…\)` to keep it in the text (**Inline**).
4. Save the formula.

![A LaTeX formula on its own line, followed by an Important callout](/docs/21-formula.png)

To change it later, click **Edit** on the block. If a formula has an error, the editor shows it as red text, and students would see "LaTeX Error:" and the problem, so fix it before you submit.

## Next steps

- [Add quizzes](/docs/lessons/quizzes): Check understanding as students read.
- [Turn a lesson into slides](/docs/lessons/slides): Lay images and text out side by side.
