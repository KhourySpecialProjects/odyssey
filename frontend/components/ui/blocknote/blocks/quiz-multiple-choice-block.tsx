import { createReactBlockSpec } from "@blocknote/react";
import { defaultProps } from "@blocknote/core";
import { Trash2Icon, PlusIcon, XIcon } from "lucide-react";
import React from "react";
import { QuizRichTextInput } from "./quiz-rich-text-input";

interface AnswerOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export const MultipleChoiceQuiz = createReactBlockSpec(
  {
    type: "quiz-multiple-choice",
    propSchema: {
      ...defaultProps,
      question: {
        default: "",
      },
      options: {
        default:
          '[{"id":"1","text":"","isCorrect":true},{"id":"2","text":"","isCorrect":false}]',
      },
    },
    content: "none",
  },
  {
    render: (props) => {
      const { question } = props.block.props;

      // Parse the options from JSON string
      let options: AnswerOption[];
      try {
        options =
          typeof props.block.props.options === "string"
            ? JSON.parse(props.block.props.options)
            : props.block.props.options;

        // Validate it's an array
        if (!Array.isArray(options) || options.length === 0) {
          options = [
            { id: "1", text: "", isCorrect: true },
            { id: "2", text: "", isCorrect: false },
          ];
        }
      } catch {
        // Fallback if parsing fails
        options = [
          { id: "1", text: "", isCorrect: true },
          { id: "2", text: "", isCorrect: false },
        ];
      }

      const handleQuestionChange = (html: string) => {
        props.editor.updateBlock(props.block, {
          props: { question: html },
        });
      };

      const handleOptionTextChange = (id: string, html: string) => {
        const updatedOptions = options.map((opt: AnswerOption) =>
          opt.id === id ? { ...opt, text: html } : opt,
        );
        props.editor.updateBlock(props.block, {
          props: {
            options: JSON.stringify(updatedOptions),
          },
        });
      };

      const handleOptionCorrectChange = (id: string) => {
        const updatedOptions = options.map(
          (opt: AnswerOption) =>
            opt.id === id
              ? { ...opt, isCorrect: !opt.isCorrect } // toggle this one
              : opt, // leave others unchanged
        );

        props.editor.updateBlock(props.block, {
          props: {
            options: JSON.stringify(updatedOptions),
          },
        });
      };

      const handleAddOption = () => {
        const newOption: AnswerOption = {
          id: Date.now().toString(),
          text: "",
          isCorrect: false,
        };
        props.editor.updateBlock(props.block, {
          props: {
            options: JSON.stringify([...options, newOption]),
          },
        });
      };

      const handleRemoveOption = (id: string) => {
        if (options.length <= 2) return;
        const updatedOptions = options.filter(
          (opt: AnswerOption) => opt.id !== id,
        );
        props.editor.updateBlock(props.block, {
          props: {
            options: JSON.stringify(updatedOptions),
          },
        });
      };

      const handleDelete = () => {
        props.editor.removeBlocks([props.block]);
      };

      const editable = props.editor.isEditable;

      return (
        <div className="w-full rounded-lg border-2 border-gray-200 bg-white pb-4 dark:border-gray-700 dark:bg-gray-800">
          {/* Header */}
          <div className="mb-4 flex w-full flex-row items-center justify-between p-4">
            <h2 className="text-sm font-semibold tracking-wide text-black dark:text-white">
              Multiple Choice Quiz
            </h2>
            {editable && (
              <Trash2Icon
                className="cursor-pointer text-red-600 hover:text-red-700"
                onClick={handleDelete}
                onMouseDown={(e) => e.preventDefault()}
                data-testid="delete-block"
              />
            )}
          </div>

          <div className="space-y-6 px-4">
            {/* Question */}
            <div>
              <label className="mb-2 block text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                Question:
              </label>
              <QuizRichTextInput
                readOnly={!editable}
                value={question}
                onChange={handleQuestionChange}
                minHeight="80px"
              />
            </div>

            {/* Answer Options */}
            <div>
              <label className="mb-2 block text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                Answer Options:
              </label>
              <div className="space-y-3">
                {options.map((option: AnswerOption) => (
                  <div key={option.id} className="flex items-start gap-2">
                    {/* Checkbox for correct answer */}
                    <input
                      type="checkbox"
                      checked={option.isCorrect}
                      onChange={() => handleOptionCorrectChange(option.id)}
                      disabled={!editable}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="mt-4 h-5 w-5 cursor-pointer"
                    />

                    {!editable && option.isCorrect && (
                      <span className="mt-4 text-sm font-medium">
                        (correct)
                      </span>
                    )}

                    {/* Option text */}
                    <div className="flex-1">
                      <QuizRichTextInput
                        readOnly={!editable}
                        key={option.id}
                        value={option.text}
                        onChange={(html) =>
                          handleOptionTextChange(option.id, html)
                        }
                        minHeight="60px"
                      />
                    </div>

                    {/* Delete option button */}
                    {editable && options.length > 2 && (
                      <button
                        onClick={() => handleRemoveOption(option.id)}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="mt-3 rounded p-2 text-red-600 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-900/20"
                      >
                        <XIcon size={20} color="red" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Add Option Button */}
              {editable && options.length < 6 && (
                <button
                  onClick={handleAddOption}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="mt-3 flex items-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
                >
                  <PlusIcon size={16} />
                  Add Option
                </button>
              )}
            </div>
          </div>
        </div>
      );
    },
  },
);
