---
description: "Learn how to turn lecture slides or notes into lessons."
---

When you import a PDF or PowerPoint file, AI splits it into lessons, and you review them before Odyssey creates them. A Markdown file becomes one lesson. Imported lessons open in the block editor.

## Import a PDF or PowerPoint file

1. In the sidebar, next to **Lessons**, click **Import lessons**, then **Import from File (PDF/PPTX)**.
2. Drop a .pdf or .pptx file of up to 25 MB into the box, or click the box to choose one.

   ![The Import from PDF or PPTX dialog, with the box to drop a file into](/docs/49-import-file.png)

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

![The import preview with lessons to rename, merge and expand](/docs/05-import-preview.png)

> AI does the splitting. Read every lesson before you submit, because the reviewer will.

## Limits and errors

- **Long files:** Odyssey uses about the first 100,000 characters and warns you.
- **Scanned PDFs** have no text to read, and **password-protected PDFs** can't be opened. Both show an error.
- **Hourly limit:** AI imports are limited per hour. When you reach the limit, you see "Rate limit reached. Try again in N minutes."
- **Partial failure:** If some lessons fail, Odyssey still adds the rest and tells you how many failed.
- **Total failure:** You return to the preview to try again.

## Import a Markdown file

1. In the sidebar, next to **Lessons**, click **Import lessons**, then **Import from Markdown**.
2. Upload a .md file of up to 5 MB, or paste the text.
3. Click **Import Lesson**. Odyssey creates one lesson.

> Code blocks aren't imported. After importing, add them again with **Code Block**.

## Next steps

- [Write in the block editor](/docs/lessons/block-editor): Edit the imported lessons.
- [Run the Pre-publish checks](/docs/checks): Catch what the import missed.
