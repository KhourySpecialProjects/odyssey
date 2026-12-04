// Type-only: keeps enrollment-carry free of a runtime cycle with publish-edit.
import type { PublishEditContext } from './publish-edit';

const ENROLLMENT_UID = 'api::enrollment.enrollment';
const LESSON_UID = 'api::lesson.lesson';

type Row = Record<string, any>;

/**
 * Carries the draft's enrollments onto the live droplet. Runs inside the publish
 * transaction, after the lessons are synced, so `lessonMap` (draft lesson id ->
 * live lesson id) is final and errors roll the whole publish back.
 *
 * - A user with no live enrollment keeps theirs: it is moved, and its viewed
 *   lessons are re-pointed onto the live lessons (lessons with no live
 *   counterpart are dropped).
 * - A user who already has a live enrollment (typically an author who previewed
 *   the draft) gets a merge: the union of viewed lessons, the live enrollment's
 *   completion state and other fields untouched, then the draft enrollment is
 *   deleted.
 *
 * Returns how many draft enrollments were handled (moved or merged).
 */
export async function carryEnrollmentsToLive(
  ctx: PublishEditContext,
  lessonMap: Map<number, number>,
): Promise<number> {
  if (!strapi.db.inTransaction()) {
    throw new Error(
      'carryEnrollmentsToLive must run inside strapi.db.transaction()',
    );
  }
  if (ctx.enrollmentDocumentIds.length === 0) return 0;

  const liveLessons = (await strapi.documents(LESSON_UID).findMany({
    filters: { id: { $in: [...new Set(lessonMap.values())] } },
    fields: ['id'],
  })) as Row[];
  const liveDocumentId = new Map<number, string>(
    liveLessons.map((l) => [l.id, l.documentId]),
  );
  /** Draft lesson id -> live lesson documentId; undefined when it has no live lesson. */
  const toLive = (draftLessonId: number): string | undefined => {
    const liveId = lessonMap.get(draftLessonId);
    return liveId === undefined ? undefined : liveDocumentId.get(liveId);
  };

  const populate = {
    authorizedUser: { fields: ['id'] },
    viewedLessons: { fields: ['id'] },
  };
  const liveEnrollments = (await strapi.documents(ENROLLMENT_UID).findMany({
    filters: { droplet: { id: ctx.original.id } },
    populate,
  } as any)) as Row[];
  const draftEnrollments = (await strapi.documents(ENROLLMENT_UID).findMany({
    filters: { droplet: { id: ctx.draft.id } },
    populate,
    sort: ['id:asc'],
  } as any)) as Row[];

  // The enrollment each user will have on the live droplet, with its viewed lessons.
  const byUser = new Map<number, { documentId: string; viewed: Set<string> }>();
  for (const e of liveEnrollments) {
    if (e.authorizedUser?.id == null || byUser.has(e.authorizedUser.id)) continue;
    byUser.set(e.authorizedUser.id, {
      documentId: e.documentId,
      viewed: new Set((e.viewedLessons ?? []).map((l: Row) => l.documentId)),
    });
  }

  for (const draftEnrollment of draftEnrollments) {
    const carried = new Set<string>();
    for (const lesson of draftEnrollment.viewedLessons ?? []) {
      const target = toLive(lesson.id);
      if (target) carried.add(target);
    }
    const userId: number | undefined = draftEnrollment.authorizedUser?.id;
    const existing = userId === undefined ? undefined : byUser.get(userId);

    if (existing) {
      const union = new Set([...existing.viewed, ...carried]);
      if (union.size !== existing.viewed.size) {
        await strapi.documents(ENROLLMENT_UID).update({
          documentId: existing.documentId,
          data: { viewedLessons: { set: [...union] } } as any,
        });
        existing.viewed = union;
      }
      await strapi
        .documents(ENROLLMENT_UID)
        .delete({ documentId: draftEnrollment.documentId });
      continue;
    }

    await strapi.documents(ENROLLMENT_UID).update({
      documentId: draftEnrollment.documentId,
      data: {
        droplet: ctx.original.documentId,
        viewedLessons: { set: [...carried] },
      } as any,
    });
    if (userId !== undefined) {
      byUser.set(userId, {
        documentId: draftEnrollment.documentId,
        viewed: carried,
      });
    }
  }

  return draftEnrollments.length;
}
