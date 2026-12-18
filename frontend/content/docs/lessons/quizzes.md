---
description: "Learn how to check students' understanding with multiple-choice, true/false and open-ended questions."
---

Quizzes let students test themselves as they read. Each quiz opens with "Test your knowledge and see what you just learned.", and students can try each question as many times as they like.

Question and answer fields take **bold**, _italic_ and inline code.

## Add a multiple-choice question

1. Select **Multiple Choice Quiz** from the block menu. It starts with 2 options, the first marked correct.
2. Under **Question:**, type the question.
3. Under **Answer Options:**, type each option. Click **Add Option** for more, up to 6. To remove one, click its ×; a question keeps at least 2.
4. Tick the checkbox beside every correct option. More than one can be correct.

![A multiple-choice question in the block editor, with the correct option ticked](/docs/22-quiz.png)

What students see:

- **One correct option:** "Select one answer", with round buttons.
- **Several correct options:** "Choose multiple answers", with checkboxes. Students must pick exactly the correct set.
- **After Check Answer:** "That's Right!" with **View Answer**, or "Not Quite", what they picked and **Try Again**.

Options appear in the order you wrote them.

![A question answered wrong, showing Not Quite, the student's pick and Try Again](/docs/47-quiz-not-quite.png)

## Add a true/false question

1. Select **True/False Quiz** from the block menu.
2. Under **Question:**, type the statement.
3. Under **Correct Answer:**, click **True** or **False**. True is selected at first.

Students answer it like a multiple-choice question with two options.

## Add an open-ended question

1. Select **Open-Ended Quiz** from the block menu.
2. Under **Question:**, type the question.
3. Under **Correct Answer:**, type the answer.

"Student answers will be checked for exact match (case-insensitive, HTML stripped)". Odyssey ignores capital letters, extra spaces and formatting, but every word and character must match. Keep answers short, such as a number, a word or a short phrase, and on one line: paragraphs are run together before they're compared.

Students type in "Type your answer here..." and click **Check Answer**. After 3 wrong tries, they can click **View Correct Answer**.

## Check your quizzes

The editor lets you save a quiz with no correct option or a blank option. The [Pre-publish checks](/docs/checks) flag:

- questions with no text;
- multiple-choice questions with fewer than 2 options, blank or repeated options, or no correct option;
- open-ended questions with no correct answer.

## Next steps

- [Add code, notebooks and sandboxes](/docs/lessons/code): Let students read, edit and run code.
- [Run the Pre-publish checks](/docs/checks): Catch quiz problems before you submit.
