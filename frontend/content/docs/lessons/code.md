---
description: "Learn how to show code that students can read, edit and run."
---

## Choose a block

| Block             | Use it for                                                                          | Where it runs                                           |
| ----------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **Code Block**    | Examples in one of 16 languages, runnable in 14                                     | Python in the browser; other languages on a code runner |
| **Notebook Code** | Python exercises that build on each other, use the droplet's datasets or have tests | In the browser                                          |
| **Live Sandbox**  | Web pages in HTML, CSS and JavaScript, or React, with a live preview                | In the browser                                          |

## Add a Code Block

1. Select **Code Block** from the block menu. It starts as Python, editable and runnable.
2. Choose the language: JavaScript, TypeScript, Python, Java, C++, C, C#, PHP, Ruby, Bash, Go, Rust, Kotlin, Swift, JSON or Plain Text. Languages that can run show **Executable**; JSON and Plain Text can't run.
3. Click the code area ("Click to edit"), type your code, then click **Save**.
4. Choose what students can do:
   - **Editable** ("Learners can edit") or **Locked** ("Read-only").
   - **Runnable** ("Can run code") or **View Only** ("Cannot run code").
5. (Optional) Click **Run Code** to test it. The result appears under **Output:** or **Error:**.

![A Python Code Block in a lesson](/docs/23-code-block.png)

You can also type a code fence to make a Code Block. Learn more about [typing shortcuts](/docs/lessons/block-editor).

Students see the language and a **Runnable** badge. In an editable block, they can change the code, click **Done**, and click **Reset** to get yours back.

## Add Notebook Code

Notebook Code is a Python cell, like one in a Jupyter notebook. Notebook cells share one Python session, so a variable set in one cell is available to the cells after it once the student runs them in order.

1. Select **Notebook Code** from the block menu.
2. Type Python in the cell. It saves when you click away.
3. Choose **Editable** or **View only**.
4. (Optional) Click **Run cell** to test it.

numpy, pandas and matplotlib are ready to use, and other packages install the first time they're imported. matplotlib charts appear under the cell, without `plt.show()`. The first run shows "Initializing Python runtime..." while Python loads.

![A Notebook Code cell after Run cell, with its output under the code](/docs/46-notebook-code.png)

### Use datasets

1. Upload the files in the [Overview](/docs/create/overview)'s **Datasets** section: CSV, JSON or XLSX, up to 25 MB each and 5 per droplet.
2. In a cell, import pandas and load a file by its name, for example `import pandas as pd`, then `pd.read_csv("scores.csv")`.

Only Notebook Code can read datasets. The checks flag datasets that no code block uses.

### Add test cases

1. Click **Test Cases** under the cell.
2. Write Python `assert` statements, one per line, for example `assert total == 42, "total should be 42"`.

When a student clicks **Run Tests**, Odyssey runs their code, then your asserts. It shows "All tests passed", or the first failure, for example "FAIL: total should be 42".

> Students can't see test cases on the page, but they're sent to the student's browser. Don't put anything in them you wouldn't show students.

## Add a Live Sandbox

1. Select **Live Sandbox** from the block menu.
2. Choose a template: **Vanilla JS**, **React** or **React + TypeScript**.
3. Edit the files. To add one, click **Add file**, enter a name that starts with /, such as “/styles.css”, and click **Create**.
4. (Optional) Lock what students shouldn't change: click a file's lock (**Lock /path**), or lock the whole sandbox ("Students can edit — click to lock").

The preview updates as you type. Use **Hide preview**, **Show/Hide file explorer** and **Enter fullscreen** to make room. Students can edit unlocked files, and add and delete files.

Switching templates resets your code ("Switching templates will reset your code. Continue?"), and so does **Reset to template defaults**.

A sandbox holds up to 20 files. File names can be up to 50 characters, start with /, and use only letters, numbers, dots, hyphens, underscores and slashes.

## Limits

- **Python** stops after 30 seconds: "Execution timed out (30s)".
- **Other languages:** code up to 50,000 bytes and 10 runs a minute ("Rate limit exceeded. Try again in a minute."), with a short time limit for each run.
- **No code runner set up:** languages other than Python show "Code execution for this language is currently unavailable."

## Next steps

- [Turn a lesson into slides](/docs/lessons/slides): Lay code and text out side by side.
- [Run the Pre-publish checks](/docs/checks): Catch empty code blocks and unsupported languages.
