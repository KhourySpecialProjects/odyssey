import type { LearnerContext } from "@/lib/mentor/learner";

/** A Mentor learner context, as getLearnerContext returns it */
export function learnerContextData(
  overrides: Partial<LearnerContext> = {},
): LearnerContext {
  return {
    finished: [
      {
        name: "SQL Basics",
        tags: ["sql"],
        difficulty: "Beginner",
        month: "2026-09",
      },
    ],
    inProgress: [],
    prerequisites: [],
    viewedLessons: [],
    ...overrides,
  };
}
