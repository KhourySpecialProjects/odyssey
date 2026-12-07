import { render, screen } from "@testing-library/react";

// Run each block's render function directly, as the sandpack block test does
jest.mock("@blocknote/react", () => ({
  createReactBlockSpec: (
    config: unknown,
    implementation: { render: (props: unknown) => unknown },
  ) => ({ config, implementation }),
}));
jest.mock("@blocknote/core", () => ({ defaultProps: {} }));
jest.mock("@/components/ui/blocknote/blocks/quiz-rich-text-input", () => ({
  QuizRichTextInput: ({ readOnly }: { readOnly?: boolean }) => (
    <div data-testid="rich-input" data-readonly={String(!!readOnly)} />
  ),
}));

import { TrueFalseQuiz } from "@/components/ui/blocknote/blocks/quiz-true-false-block";
import { MultipleChoiceQuiz } from "@/components/ui/blocknote/blocks/quiz-multiple-choice-block";
import { OpenEndedQuiz } from "@/components/ui/blocknote/blocks/quiz-open-ended-block";

type Spec = { implementation: { render: (p: unknown) => React.ReactElement } };

const block = {
  "true-false": { props: { question: "q", correctAnswer: true } },
  "multiple-choice": {
    props: {
      question: "q",
      options: JSON.stringify([
        { id: "1", text: "a", isCorrect: true },
        { id: "2", text: "b", isCorrect: false },
        { id: "3", text: "c", isCorrect: false },
      ]),
    },
  },
  "open-ended": { props: { question: "q", correctAnswer: "a" } },
};
const specs = {
  "true-false": TrueFalseQuiz,
  "multiple-choice": MultipleChoiceQuiz,
  "open-ended": OpenEndedQuiz,
} as unknown as Record<keyof typeof block, Spec>;

const show = (kind: keyof typeof block, isEditable: boolean) =>
  render(
    specs[kind].implementation.render({
      block: block[kind],
      editor: { isEditable },
    }),
  );

describe("quiz blocks follow editor.isEditable", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each(Object.keys(block) as (keyof typeof block)[])(
    "%s: locked has no Trash, locked inputs and disabled answers",
    (kind) => {
      show(kind, false);

      expect(screen.queryByTestId("delete-block")).toBeNull();
      for (const input of screen.getAllByTestId("rich-input"))
        expect(input).toHaveAttribute("data-readonly", "true");
      for (const el of [
        ...screen.queryAllByRole("button"),
        ...screen.queryAllByRole("checkbox"),
      ])
        expect(el).toBeDisabled();
    },
  );

  it.each(Object.keys(block) as (keyof typeof block)[])(
    "%s: editable keeps Trash and live inputs",
    (kind) => {
      show(kind, true);

      expect(screen.getByTestId("delete-block")).toBeInTheDocument();
      for (const input of screen.getAllByTestId("rich-input"))
        expect(input).toHaveAttribute("data-readonly", "false");
      for (const el of [
        ...screen.queryAllByRole("button"),
        ...screen.queryAllByRole("checkbox"),
      ])
        expect(el).toBeEnabled();
    },
  );

  it("marks the correct answer with text when locked", () => {
    show("true-false", false);
    expect(screen.getByRole("button", { name: /True/ })).toHaveTextContent(
      "(correct)",
    );
    expect(screen.getByRole("button", { name: "False" })).not.toHaveTextContent(
      "(correct)",
    );
  });

  it("marks only the correct option in multiple choice when locked", () => {
    show("multiple-choice", false);
    expect(screen.getAllByText("(correct)")).toHaveLength(1);
  });
});
