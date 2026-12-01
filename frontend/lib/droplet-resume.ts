type LessonRef = { id: number; slug: string; name: string; orderIndex: number };

export type ResumeTarget = {
  kind: "start" | "resume" | "review";
  /** "Start lesson 1", "Resume lesson 2" or "Review lessons". */
  label: string;
  lesson: LessonRef;
  /** Title shown as a caption under the button. */
  caption: string;
  completed: number;
  total: number;
};

/**
 * Picks where the overview button should send the learner: the first lesson
 * (by orderIndex) they haven't finished, or the first lesson to review once
 * all are done. Returns null when the droplet has no lessons.
 */
export function getResumeTarget(
  lessons: LessonRef[] | undefined,
  completedLessonIds: number[],
): ResumeTarget | null {
  if (!lessons || lessons.length === 0) return null;

  const sorted = [...lessons].sort((a, b) => a.orderIndex - b.orderIndex);
  const done = new Set(completedLessonIds);
  const completed = sorted.filter((l) => done.has(l.id)).length;
  const index = sorted.findIndex((l) => !done.has(l.id));
  const base = { completed, total: sorted.length };

  if (index === -1) {
    return {
      ...base,
      kind: "review",
      label: "Review lessons",
      lesson: sorted[0],
      caption: sorted[0].name,
    };
  }
  const lesson = sorted[index];
  return {
    ...base,
    kind: completed === 0 ? "start" : "resume",
    label: completed === 0 ? "Start lesson 1" : `Resume lesson ${index + 1}`,
    lesson,
    caption: lesson.name,
  };
}
