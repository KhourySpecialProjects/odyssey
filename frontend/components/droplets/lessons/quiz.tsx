import { Quiz } from "@/types";
import { QuizQuestionBlock } from "./quiz-question";

export function QuizBlock({
  data,
  lessonId,
  dropletId,
  dropletName,
  lessonName,
  userId,
}: {
  data: Quiz;
  lessonId: number;
  dropletId?: number;
  dropletName?: string;
  lessonName?: string;
  userId?: number;
}) {
  return (
    <section
      data-check-in
      tabIndex={-1}
      aria-label="Check-in"
      className="focus-visible:outline-focus bg-subtle -mx-6 my-12 scroll-mt-24 rounded-lg border px-6 py-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <p className="text-muted text-center">
        Test your knowledge and see what you just learned.
      </p>
      <div>
        {data.questions.map((question) => {
          return (
            <div
              key={question.id}
              id="quiz-question"
              className="bg-surface mx-auto mt-8 w-full max-w-2xl rounded-lg border p-6"
            >
              <QuizQuestionBlock
                question={question}
                lessonId={lessonId}
                dropletId={dropletId}
                dropletName={dropletName}
                lessonName={lessonName}
                userId={userId}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
