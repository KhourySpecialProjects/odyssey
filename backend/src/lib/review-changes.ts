import { planLessonSync, type SyncableLesson } from './lesson-sync';
import {
  DRAFT_GONE_MESSAGE,
  DROPLET_UID,
  lessonsPopulate,
  PublishEditError,
  type DraftRef,
} from './publish-edit';

type Row = Record<string, any>;
export type LessonChange = 'added' | 'changed' | 'unchanged';
export type ReviewChanges = {
  liveCopy: boolean;
  lessons: { id: number; title: string; change: LessonChange }[];
  removed: { id: number; title: string }[];
};

/** Read-only: what a live-copy edit changes against its original, per draft lesson. */
export async function reviewChanges(ref: DraftRef): Promise<ReviewChanges> {
  const draft = (await strapi.documents(DROPLET_UID).findFirst({
    filters: ref,
    fields: ['id', 'originalDropletId'],
    populate: { lessons: lessonsPopulate },
  } as any)) as Row | null;
  if (!draft) throw new PublishEditError(404, DRAFT_GONE_MESSAGE);

  const draftLessons: Row[] = [...(draft.lessons ?? [])].sort(
    (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0) || a.id - b.id,
  );
  const live = draft.originalDropletId
    ? ((await strapi.documents(DROPLET_UID).findFirst({
        filters: { id: draft.originalDropletId },
        fields: ['id'],
        populate: { lessons: lessonsPopulate },
      } as any)) as Row | null)
    : null;

  if (!live) {
    return {
      liveCopy: false,
      lessons: draftLessons.map((l) => ({ id: l.id, title: l.name, change: 'added' as const })),
      removed: [],
    };
  }

  const plan = planLessonSync(draftLessons as SyncableLesson[], (live.lessons ?? []) as SyncableLesson[]);
  const change = new Map<number, LessonChange>();
  // A pure move is not a content change for a reviewer.
  plan.updates.forEach((u) => {
    const { orderIndex: _moved, ...content } = u.changes;
    change.set(u.draftLessonId, Object.keys(content).length ? 'changed' : 'unchanged');
  });
  plan.unchanged.forEach((u) => change.set(u.draftLessonId, 'unchanged'));
  plan.creates.forEach((c) => change.set(c.draftLessonId, 'added'));

  return {
    liveCopy: true,
    lessons: draftLessons.map((l) => ({
      id: l.id,
      title: l.name,
      change: change.get(l.id) ?? 'unchanged',
    })),
    removed: plan.deletes.map((d) => ({ id: d.liveLessonId, title: d.name })),
  };
}
