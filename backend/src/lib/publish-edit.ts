import { randomUUID } from 'node:crypto';
import { moveReviewsToLive } from './review-move';
import {
  planLessonSync,
  usesBlocksV2,
  type LessonSyncPlan,
  type SyncableLesson,
} from './lesson-sync';

export const DROPLET_UID = 'api::droplet.droplet';
export const LESSON_UID = 'api::lesson.lesson';
export const ENROLLMENT_UID = 'api::enrollment.enrollment';
export const OVERVIEW_SCAN_UID = 'api::overview-scan.overview-scan';
export const DISMISSAL_UID =
  'api::overview-scan-dismissal.overview-scan-dismissal';

/** Document Service populate for a lesson's blocks: one `on` fragment per dynamic-zone component. */
export const LESSON_BLOCKS_POPULATE = {
  blocks: {
    on: {
      'droplets.generic': true,
      'droplets.video': true,
      'droplets.callout': true,
      'droplets.expandable': true,
      'droplets.quiz': {
        populate: { questions: { populate: ['answerOptions'] } },
      },
      'droplets.open-ended-quiz': { populate: ['questions'] },
    },
  },
};

/** Per-call unique slug: uid validation runs before beforeCreate swaps in the real one. */
const slugPlaceholder = () => `publish-${randomUUID()}`;

/** Shown for a missing draft, by the guard and by the controller for a bad `:id`. */
export const DRAFT_GONE_MESSAGE =
  'This draft no longer exists. It may already have been published.';

export function assertInTransaction(step: string): void {
  if (!strapi.db.inTransaction()) {
    throw new Error(`${step} must run inside strapi.db.transaction()`);
  }
}

/** A guard failure the controller maps to its HTTP status. */
export class PublishEditError extends Error {
  status: 400 | 403 | 404 | 409;

  constructor(status: 400 | 403 | 404 | 409, message: string) {
    super(message);
    this.name = 'PublishEditError';
    this.status = status;
  }
}

export type DraftRef = { id: number } | { documentId: string };

type Row = Record<string, any>;

export type PublishEditContext = {
  draft: Row;
  original: Row;
  plan: LessonSyncPlan;
  draftLessons: Row[];
  enrollmentDocumentIds: string[];
};

export type PublishEditSummary = {
  slug: string;
  originalDropletId: number;
  lessons: {
    updated: number;
    unchanged: number;
    created: number;
    deleted: number;
  };
  enrollmentsMoved: number;
};

const lessonsPopulate = {
  sort: ['orderIndex:asc'],
  populate: { ...LESSON_BLOCKS_POPULATE, droplets: { fields: ['id'] } },
};

/** Locks a droplet row until the transaction ends (no-op on SQLite). */
export async function lockDroplet(id: number): Promise<void> {
  await strapi.db
    .queryBuilder(DROPLET_UID)
    .select(['id'])
    .where({ id })
    .forUpdate()
    .first()
    .execute();
}

/**
 * Locks lesson rows until the transaction ends (no-op on SQLite). Ids are
 * locked in ascending order so two deleters can't deadlock.
 *
 * Why this closes the delete/connect race on Postgres: the droplet-lesson
 * join table has a foreign key on its lesson column to the lessons table
 * (@strapi/database dist/metadata/relations.js, createJoinTable, the
 * `foreignKeys` entry with `referencedTable: targetMeta.tableName`, ~lines
 * 398-421, ON DELETE CASCADE; verified on 5.56.0). Inserting a link row takes
 * FOR KEY SHARE on the referenced lessons row, which conflicts with FOR
 * UPDATE, so a concurrent connect waits until this transaction commits and
 * then fails cleanly if the lesson is gone.
 */
export async function lockLessons(ids: number[]): Promise<void> {
  assertInTransaction('lockLessons');
  if (ids.length === 0) return;
  const sorted = [...ids].sort((a, b) => a - b);
  await strapi.db
    .queryBuilder(LESSON_UID)
    .select(['id'])
    .where({ id: { $in: sorted } })
    .orderBy({ id: 'asc' })
    .forUpdate()
    .execute();
}

/** Adds the lesson name to an error without changing its class, so a ValidationError stays one. */
function annotate(err: unknown, lessonName: string): unknown {
  if (err instanceof Error)
    err.message = `lesson "${lessonName}": ${err.message}`;
  return err;
}

/** Locks, reads and guards, then plans. Must run inside a transaction. */
export async function preparePublishEdit(input: {
  draft: DraftRef;
  originalDropletId: number;
}): Promise<PublishEditContext> {
  assertInTransaction('preparePublishEdit');
  const gone = () => new PublishEditError(404, DRAFT_GONE_MESSAGE);

  const found = await strapi.documents(DROPLET_UID).findFirst({
    filters: input.draft,
    fields: ['id'],
  });
  if (!found) throw gone();

  // Lock order is always draft, then original.
  await lockDroplet(Number(found.id));
  await lockDroplet(input.originalDropletId);

  // Re-read after the lock: a concurrent publish may have deleted the draft meanwhile.
  const draft = (await strapi.documents(DROPLET_UID).findFirst({
    filters: { id: found.id },
    populate: {
      tags: { fields: ['id'] },
      prerequisites: { fields: ['id'] },
      postrequisites: { fields: ['id'] },
      authorized_users: { fields: ['id'] },
      learningObjectives: true,
      nextSteps: true,
      lessons: lessonsPopulate,
    },
  } as any)) as Row | null;
  if (!draft) throw gone();

  if (draft.id === input.originalDropletId) {
    throw new PublishEditError(
      409,
      'A droplet cannot be published over itself.',
    );
  }
  if (draft.originalDropletId == null) {
    throw new PublishEditError(
      409,
      'This droplet is not an edit of a published droplet.',
    );
  }
  if (draft.originalDropletId !== input.originalDropletId) {
    throw new PublishEditError(
      409,
      'This draft was made from a different droplet.',
    );
  }
  if (draft.status === 'published') {
    throw new PublishEditError(409, 'This draft has already been published.');
  }

  const original = (await strapi.documents(DROPLET_UID).findFirst({
    filters: { id: input.originalDropletId },
    populate: { lessons: lessonsPopulate },
  } as any)) as Row | null;
  if (!original)
    throw new PublishEditError(404, 'The original droplet no longer exists.');

  if (draft.difficulty == null) {
    throw new PublishEditError(
      400,
      'Draft droplet is missing a difficulty. Set it in the editor before publishing.',
    );
  }

  const draftLessons: Row[] = draft.lessons ?? [];
  const originalLessons: Row[] = original.lessons ?? [];
  if (draftLessons.length === 0 && originalLessons.length > 0) {
    throw new PublishEditError(
      400,
      'This draft has no lessons. Add at least one lesson before publishing.',
    );
  }

  const plan = planLessonSync(
    draftLessons as SyncableLesson[],
    originalLessons as SyncableLesson[],
  );
  const emptied = plan.updates.find(
    (update) =>
      Array.isArray(update.changes.blocks) &&
      update.changes.blocks.length === 0,
  );
  if (emptied) {
    throw new PublishEditError(
      400,
      `Lesson "${emptied.name}" has no content. Add content or delete the lesson before publishing.`,
    );
  }

  const enrollments = await strapi.documents(ENROLLMENT_UID).findMany({
    filters: { droplet: { id: draft.id } },
    fields: ['id'],
  });

  return {
    draft,
    original,
    plan,
    draftLessons,
    enrollmentDocumentIds: enrollments.map((e) => e.documentId),
  };
}

/** The original droplet's update body. An empty draft list leaves the live list as is (Q3). */
function dropletUpdateData(draft: Row): Row {
  const ids = (list?: Row[]) => (list ?? []).map((item) => item.documentId);
  const data: Row = {
    name: String(draft.name).replace(/^\[EDIT\]\s*/i, ''),
    status: 'published',
    difficulty: draft.difficulty || null,
  };
  if (draft.focusArea) data.focusArea = draft.focusArea;
  if (draft.type) data.type = draft.type;
  if (draft.description !== undefined) data.description = draft.description;
  if (draft.overview !== undefined) data.overview = draft.overview;
  for (const key of ['tags', 'prerequisites', 'postrequisites']) {
    if (draft[key]?.length > 0) data[key] = { set: ids(draft[key]) };
  }
  if (draft.learningObjectives?.length > 0) {
    data.learningObjectives = draft.learningObjectives.map((o: Row) => ({
      objective: o.objective,
    }));
  }
  if (draft.nextSteps?.length > 0) {
    data.nextSteps = draft.nextSteps.map(({ id, ...step }: Row) => step);
  }
  return data;
}

/** Writes the original droplet, its lessons and the enrollment moves, sequentially. */
export async function applyPublishEdit(ctx: PublishEditContext): Promise<{
  lessonMap: Map<number, number>;
  counts: PublishEditSummary['lessons'] & { enrollmentsMoved: number };
}> {
  assertInTransaction('applyPublishEdit');
  const { draft, original, plan, enrollmentDocumentIds } = ctx;
  const liveDocumentId = new Map<number, string>(
    (original.lessons ?? []).map((l: Row) => [l.id, l.documentId]),
  );
  const lessonMap = new Map<number, number>();

  await strapi.documents(DROPLET_UID).update({
    documentId: original.documentId,
    data: dropletUpdateData(draft),
  });

  for (const update of plan.updates) {
    try {
      await strapi.documents(LESSON_UID).update({
        documentId: liveDocumentId.get(update.liveLessonId)!,
        data: update.changes as any,
      });
    } catch (err) {
      throw annotate(err, update.name);
    }
    lessonMap.set(update.draftLessonId, update.liveLessonId);
  }
  for (const kept of plan.unchanged)
    lessonMap.set(kept.draftLessonId, kept.liveLessonId);

  for (const create of plan.creates) {
    try {
      const created = await strapi.documents(LESSON_UID).create({
        data: {
          ...create.data,
          slug: slugPlaceholder(),
          droplets: [original.documentId],
        } as any,
      });
      lessonMap.set(create.draftLessonId, Number(created.id));
    } catch (err) {
      throw annotate(err, create.name);
    }
  }

  for (const del of plan.deletes) {
    try {
      await strapi.documents(LESSON_UID).delete({
        documentId: liveDocumentId.get(del.liveLessonId)!,
      });
    } catch (err) {
      throw annotate(err, del.name);
    }
  }

  for (const documentId of enrollmentDocumentIds) {
    await strapi.documents(ENROLLMENT_UID).update({
      documentId,
      data: { droplet: original.documentId } as any,
    });
  }

  return {
    lessonMap,
    counts: {
      updated: plan.updates.length,
      unchanged: plan.unchanged.length,
      created: plan.creates.length,
      deleted: plan.deletes.length,
      enrollmentsMoved: enrollmentDocumentIds.length,
    },
  };
}

/** Where a scan flag sits: a lesson id (or "droplet") and a block id. */
export type FlagLocation = { partId: string; blockId: string | null };

/** The scan's id for a v1 block, matching the frontend snapshot. */
const v1BlockId = (block: Row, index: number): string =>
  String(block?.id ?? `block-${index + 1}`);

/**
 * Maps a draft flag's location to the live droplet's: the live lesson id, and for v1 lessons
 * the live block at the same position (v1 writes give blocks new ids). The droplet page and
 * v2 block ids are the same on both sides.
 */
export async function liveFlagLocations(
  ctx: PublishEditContext,
  lessonMap: Map<number, number>,
): Promise<(location: FlagLocation) => FlagLocation> {
  const draftLessons = new Map<number, Row>(
    ctx.draftLessons.map((l) => [Number(l.id), l]),
  );
  const liveLessons = new Map<number, Row>(
    (
      (await strapi.documents(LESSON_UID).findMany({
        filters: { id: { $in: [...new Set(lessonMap.values())] } },
        fields: ['id'],
        populate: LESSON_BLOCKS_POPULATE,
      } as any)) as Row[]
    ).map((l) => [Number(l.id), l]),
  );

  return ({ partId, blockId }) => {
    const draftLesson = draftLessons.get(Number(partId));
    const liveId = lessonMap.get(Number(partId));
    if (partId === 'droplet' || !draftLesson || liveId === undefined) {
      return { partId, blockId };
    }
    let liveBlockId = blockId;
    if (blockId != null && !usesBlocksV2(draftLesson as SyncableLesson)) {
      const index = (draftLesson.blocks ?? []).findIndex(
        (b: Row, i: number) => v1BlockId(b, i) === blockId,
      );
      const liveBlock = liveLessons.get(liveId)?.blocks?.[index];
      if (index !== -1 && liveBlock) liveBlockId = v1BlockId(liveBlock, index);
    }
    return { partId: String(liveId), blockId: liveBlockId };
  };
}

/** A scan's saved results with every flag moved to its live location. */
function resultsAtLive(
  results: unknown,
  toLive: (location: FlagLocation) => FlagLocation,
): unknown {
  if (!Array.isArray(results)) return results;
  return results.map((check: Row) => ({
    ...check,
    rules: (check.rules ?? []).map((rule: Row) => ({
      ...rule,
      flags: (rule.flags ?? []).map((flag: Row) => ({
        ...flag,
        ...toLive({ partId: flag.partId, blockId: flag.blockId ?? null }),
      })),
    })),
  }));
}

/**
 * Re-points the draft's overview scans at the original, so its scan history carries over.
 * Their flags move to the live lessons and blocks, so dismissals still match them.
 */
export async function moveOverviewScansToLive(
  ctx: PublishEditContext,
  toLive: (location: FlagLocation) => FlagLocation,
): Promise<void> {
  assertInTransaction('moveOverviewScansToLive');
  const scans = await strapi.documents(OVERVIEW_SCAN_UID).findMany({
    filters: { droplet: { id: ctx.draft.id } },
    fields: ['id', 'results'],
  });
  for (const scan of scans) {
    await strapi.documents(OVERVIEW_SCAN_UID).update({
      documentId: scan.documentId,
      data: {
        droplet: ctx.original.documentId,
        results: resultsAtLive(scan.results, toLive),
      } as any,
    });
  }
}

/** A flag's identity, as the frontend's flagKeyId: check, rule, part, block and message. */
const dismissalKey = (d: Row): string =>
  JSON.stringify([d.checkId, d.ruleId, d.partId, d.blockId ?? null, d.message]);

/**
 * Re-points the draft's scan dismissals at the original, moved to the live lessons and
 * blocks, so a flag dismissed while editing stays dismissed. If the original already
 * dismissed the same flag, its row wins and the draft's duplicate is deleted.
 */
export async function moveDismissalsToLive(
  ctx: PublishEditContext,
  toLive: (location: FlagLocation) => FlagLocation,
): Promise<void> {
  assertInTransaction('moveDismissalsToLive');
  const fields = ['checkId', 'ruleId', 'partId', 'blockId', 'message'] as const;
  const draftRows = await strapi.documents(DISMISSAL_UID).findMany({
    filters: { droplet: { id: ctx.draft.id } },
    fields: [...fields],
  });
  if (draftRows.length === 0) return;

  const liveRows = await strapi.documents(DISMISSAL_UID).findMany({
    filters: { droplet: { id: ctx.original.id } },
    fields: [...fields],
  });
  const seen = new Set(liveRows.map(dismissalKey));
  for (const row of draftRows) {
    const location = toLive({
      partId: row.partId,
      blockId: row.blockId ?? null,
    });
    const key = dismissalKey({ ...row, ...location });
    if (seen.has(key)) {
      await strapi
        .documents(DISMISSAL_UID)
        .delete({ documentId: row.documentId });
      continue;
    }
    seen.add(key);
    await strapi.documents(DISMISSAL_UID).update({
      documentId: row.documentId,
      data: { droplet: ctx.original.documentId, ...location } as any,
    });
  }
}

/** Deletes the draft's own lessons (never one shared with another droplet), then the draft. */
export async function deleteEditDraft(ctx: PublishEditContext): Promise<void> {
  assertInTransaction('deleteEditDraft');
  const { draft, draftLessons } = ctx;
  for (const lesson of draftLessons) {
    const sharedElsewhere = (lesson.droplets ?? []).some(
      (d: Row) => d.id !== draft.id,
    );
    if (!sharedElsewhere) {
      await strapi
        .documents(LESSON_UID)
        .delete({ documentId: lesson.documentId });
    }
  }
  await strapi.documents(DROPLET_UID).delete({ documentId: draft.documentId });
}

/** Publishes an [EDIT] draft over its original in one transaction. */
export async function publishEdit(input: {
  draft: DraftRef;
  originalDropletId: number;
}): Promise<PublishEditSummary> {
  return strapi.db.transaction(async () => {
    const ctx = await preparePublishEdit(input);
    if (ctx.draft.inReview === true) {
      throw new PublishEditError(
        409,
        'This draft is in review. Publish it from the review, or withdraw it first.',
      );
    }
    const { lessonMap, counts } = await applyPublishEdit(ctx);
    await moveReviewsToLive(ctx, lessonMap);
    const toLive = await liveFlagLocations(ctx, lessonMap);
    await moveOverviewScansToLive(ctx, toLive);
    await moveDismissalsToLive(ctx, toLive);
    await deleteEditDraft(ctx);
    const { enrollmentsMoved, ...lessons } = counts;
    return {
      slug: ctx.original.slug,
      originalDropletId: ctx.original.id,
      lessons,
      enrollmentsMoved,
    };
  });
}
