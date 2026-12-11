"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  useFormField,
} from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { RenderedContent } from "@/components/ui/rendered-content";
import { QuizQuestion } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftIcon, ArrowRightIcon, Sparkles } from "lucide-react";
import { useMemo, useRef, useState, useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { saveQuizAnswer, getQuizAnswer } from "@/lib/quiz-storage";
import posthog from "posthog-js";
import { useMentorHint } from "@/hooks/use-mentor-hint";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";
import { MentorHint } from "@/components/droplets/lessons/mentor/mentor-hint";
import { MentorRating } from "@/components/droplets/lessons/mentor/mentor-rating";
import { displayAnswer } from "@/lib/mentor/answer-text";
import { trackMentor } from "@/lib/mentor/analytics";
import { fireQuizAttempt } from "@/lib/quiz-attempt-client";

declare global {
  interface Window {
    posthog?: typeof posthog;
  }
}

const formSchema = z.object({
  answerIds: z.array(z.string()),
});

/**
 * Answer text rendered next to its input. RenderedContent is a block <div>,
 * which is invalid inside a <label>, so the input names itself through
 * aria-labelledby and clicking the text forwards the click to the input.
 */
function AnswerContent({ id, html }: { id: string; html: string }) {
  const { formItemId } = useFormField();
  return (
    <div
      className="flex-1 cursor-pointer select-none"
      onClick={(event) => {
        // Links and controls inside the answer keep their own click
        const interactive = (event.target as Element).closest(
          "a, button, input, select, textarea",
        );
        if (interactive && event.currentTarget.contains(interactive)) return;
        document.getElementById(formItemId)?.click();
      }}
    >
      <RenderedContent
        id={id}
        html={html}
        className="prose prose-sm prose-code:text-inherit prose-pre:text-base prose-p:my-0 max-w-none dark:text-slate-300"
      />
    </div>
  );
}

export function QuizQuestionBlock({
  question,
  lessonId,
  dropletId,
  dropletName,
  lessonName,
  userId,
}: {
  question: QuizQuestion;
  lessonId: number;
  dropletId?: number;
  dropletName?: string;
  lessonName?: string;
  userId?: number;
}) {
  const idPrefix = useId();
  const [showResult, setShowResult] = useState(false);
  const mentorOn = useLessonPanelStore(
    (s) => s.mentorAvailable && s.ownerLessonId === lessonId,
  );
  const mentorHint = useMentorHint({ dropletId: dropletId ?? 0, lessonId });
  // A finished hint waits here for the next Check Answer; Try Again keeps it
  const hinted = useRef(false);
  const correctAnswers = useMemo(
    () => question.answerOptions.filter((option) => option.isCorrect),
    [question],
  );

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      answerIds: [],
    },
  });

  // Initialize PostHog
  useEffect(() => {
    if (typeof window !== "undefined" && !window.posthog) {
      posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
        api_host:
          process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com",
      });

      window.posthog = posthog;

      if (userId) {
        posthog.identify(userId.toString());
      }
    }
  }, [userId]);

  useEffect(() => {
    if (mentorHint.hint?.status === "done") hinted.current = true;
  }, [mentorHint.hint?.status]);

  // Load saved answer on mount
  useEffect(() => {
    const saved = getQuizAnswer(lessonId, question.id);
    if (saved && saved.answerIds.length > 0) {
      form.reset({ answerIds: saved.answerIds });

      if (saved.showResult) {
        Promise.resolve().then(() => {
          setShowResult(true);
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restores the saved answer only when the lesson or question changes; form from useForm is stable
  }, [lessonId, question.id]);

  // Save answers whenever they change
  useEffect(() => {
    const subscription = form.watch((value) => {
      if (value.answerIds && value.answerIds.length > 0) {
        const answerIds = value.answerIds.filter(
          (id): id is string => id !== undefined,
        );
        if (answerIds.length > 0) {
          saveQuizAnswer(lessonId, question.id, answerIds, showResult);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [lessonId, question.id, showResult, form]);

  // Save showResult state changes
  useEffect(() => {
    const answerIds = form.getValues("answerIds");
    if (answerIds.length > 0) {
      saveQuizAnswer(lessonId, question.id, answerIds, showResult);
    }
  }, [showResult, lessonId, question.id, form]);

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (values.answerIds.length > 0) {
      const isCorrect = areAnswersCorrect(values.answerIds);

      // Track quiz answer submission
      posthog.capture("quiz_answer_submitted", {
        question_id: question.id,
        question_title: question.content
          .replace(/<[^>]*>/g, "")
          .substring(0, 100), // Strip HTML, limit length
        lesson_id: lessonId,
        lesson_name: lessonName,
        droplet_id: dropletId,
        droplet_name: dropletName,
        is_correct: isCorrect,
        quiz_type: "multiple_choice",
        user_id: userId,
        page: window.location.pathname,
        timestamp: new Date().toISOString(),
      });

      // If correct, track separately
      if (isCorrect) {
        posthog.capture("quiz_answered_correctly", {
          question_id: question.id,
          question_title: question.content
            .replace(/<[^>]*>/g, "")
            .substring(0, 100),
          lesson_id: lessonId,
          lesson_name: lessonName,
          droplet_id: dropletId,
          droplet_name: dropletName,
          quiz_type: "multiple_choice",
          user_id: userId,
          page: window.location.pathname,
          timestamp: new Date().toISOString(),
        });
      }

      if (hinted.current && dropletId !== undefined) {
        trackMentor("mentor_hint_next_try", {
          droplet_id: dropletId,
          lesson_id: lessonId,
          question_id: question.id,
          is_correct: isCorrect,
        });
      }
      hinted.current = false;

      fireQuizAttempt({
        userId,
        dropletId,
        lessonId,
        quizType: "choice",
        questionId: question.id,
        correct: isCorrect,
      });

      setShowResult(true);
    }
  }

  if (!correctAnswers) {
    console.error(`Quiz question ${question.id} has no correct answer.`);
    return <p className="text-center">This question could not be loaded.</p>;
  }

  function areAnswersCorrect(selectedAnswers: string[]) {
    return (
      selectedAnswers.length === correctAnswers.length &&
      selectedAnswers.every((id) =>
        correctAnswers.map((answer) => String(answer.id)).includes(id),
      )
    );
  }

  const picked = form.getValues("answerIds");
  const answeredWrong = showResult && !areAnswersCorrect(picked);
  const hint = mentorHint.hint;
  // The route decides for real; this only hides a button it would refuse
  const canExplain =
    answeredWrong &&
    mentorOn &&
    dropletId !== undefined &&
    question.answerOptions.length >= 3 &&
    correctAnswers.length === 1 &&
    picked.length === 1 &&
    hint?.status !== "done";
  // A finished hint or a refused request (retry === false) can't be re-asked
  const hintBusy =
    hint !== null && (hint.status !== "error" || !hint.error?.retry);

  function request() {
    if (hintBusy || dropletId === undefined) return;
    void mentorHint.explain(question.id, picked.map(Number));
  }

  // The events count one ask; the hint's own retry calls request() alone
  function explain() {
    if (hintBusy || dropletId === undefined) return;
    trackMentor("mentor_explain_answer", {
      droplet_id: dropletId,
      lesson_id: lessonId,
      question_id: question.id,
    });
    trackMentor("mentor_asked", {
      kind: "quiz-hint",
      droplet_id: dropletId,
      lesson_id: lessonId,
    });
    request();
  }

  return (
    <>
      <RenderedContent
        role="question"
        html={question.content}
        className="prose prose-sky prose-table:text-left prose-p:text-center prose-strong:text-inherit prose-code:text-inherit prose-headings:text-inherit prose-pre:my-2 prose-pre:text-base dark:text-slate-300"
      />

      {showResult ? (
        <div className="mt-4 rounded-md border border-slate-200 px-8 py-12 text-center">
          {areAnswersCorrect(form.getValues("answerIds")) ? (
            <div className="flex flex-col items-center">
              <Badge
                className="bg-green-100 text-lg text-green-700 hover:bg-green-200"
                role="status"
              >
                That&rsquo;s Right!
              </Badge>

              <Button
                before={<ArrowLeftIcon />}
                variant="outline"
                size="sm"
                onClick={() => setShowResult(false)}
                className="mt-2"
              >
                View Answer
              </Button>
            </div>
          ) : (
            <>
              <Badge
                className="bg-orange-100 text-lg text-orange-700 hover:bg-orange-200"
                role="status"
              >
                Not Quite
              </Badge>

              <div className="my-8">
                <span className="text-sm font-bold text-sky-700 uppercase">
                  You selected:
                </span>
                <ul>
                  {form.getValues("answerIds").map((id) => {
                    const selectedAnswer = question.answerOptions.find(
                      (opt) => String(opt.id) === id,
                    );
                    return selectedAnswer ? (
                      <li key={id}>
                        <RenderedContent
                          html={selectedAnswer.content}
                          className="prose prose-sm prose-code:text-inherit prose-pre:text-base prose-p:my-0 max-w-none dark:text-slate-300"
                        />
                      </li>
                    ) : null;
                  })}
                </ul>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  before={<ArrowLeftIcon />}
                  variant="outline"
                  onClick={() => {
                    mentorHint.clear();
                    setShowResult(false);
                  }}
                >
                  Try Again
                </Button>
                {canExplain && (
                  <Button
                    before={<Sparkles className="text-mentor" />}
                    variant="outline"
                    className="border-mentor-line text-mentor-text"
                    aria-disabled={hintBusy}
                    onClick={explain}
                  >
                    Explain my answer
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="answerIds"
              render={({ field }) => (
                <FormItem>
                  <div className="dark:text-slate-300">
                    {correctAnswers.length === 1
                      ? "Select one answer"
                      : "Choose multiple answers"}
                  </div>
                  <FormControl>
                    {correctAnswers.length === 1 ? (
                      <RadioGroup
                        onValueChange={(value) => {
                          field.onChange([value]);
                        }}
                        value={field.value[0]}
                        className="mt-4 space-y-3"
                      >
                        {question.answerOptions.map((answer) => (
                          <FormItem
                            key={answer.id}
                            className="flex items-center space-x-3"
                          >
                            <FormControl>
                              <RadioGroupItem
                                aria-labelledby={`${idPrefix}-answer-${answer.id}`}
                                value={String(answer.id)}
                                className="border dark:border-slate-50"
                              />
                            </FormControl>
                            <AnswerContent
                              id={`${idPrefix}-answer-${answer.id}`}
                              html={answer.content}
                            />
                          </FormItem>
                        ))}
                      </RadioGroup>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {question.answerOptions.map((answer) => (
                          <FormItem
                            key={answer.id}
                            className="flex items-center space-x-3"
                          >
                            <FormControl>
                              <Checkbox
                                aria-labelledby={`${idPrefix}-answer-${answer.id}`}
                                value={String(answer.id)}
                                checked={field.value.includes(
                                  String(answer.id),
                                )}
                                onCheckedChange={(checked) => {
                                  field.onChange(
                                    checked
                                      ? [...field.value, String(answer.id)]
                                      : field.value.filter(
                                          (id) => id !== String(answer.id),
                                        ),
                                  );
                                }}
                              />
                            </FormControl>
                            <AnswerContent
                              id={`${idPrefix}-answer-${answer.id}`}
                              html={answer.content}
                            />
                          </FormItem>
                        ))}
                      </div>
                    )}
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="mt-4 flex justify-end">
              <Button type="submit" after={<ArrowRightIcon />}>
                Check Answer
              </Button>
            </div>
          </form>
        </Form>
      )}
      {answeredWrong && hint && (
        <MentorHint hint={hint} onRetry={request}>
          {dropletId !== undefined && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <MentorRating
                key={hint.id}
                kind="quiz-hint"
                dropletId={dropletId}
                lessonId={lessonId}
                questionId={question.id}
                answerKey={hint.id}
                citations={hint.citations}
                answerText={displayAnswer(hint.text, {
                  streaming: false,
                }).trim()}
              />
            </div>
          )}
        </MentorHint>
      )}
    </>
  );
}
