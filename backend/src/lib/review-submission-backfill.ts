// Fills submittedAt/submittedBy on in-review droplets (ODY-1004). Raw knex: the Document Service would bump updatedAt.
const DROPLET_UID = 'api::droplet.droplet';
const REVIEW_UID = 'api::review.review';

export async function backfillReviewSubmissions(): Promise<number> {
  const droplets = (await strapi.documents(DROPLET_UID).findMany({
    filters: { inReview: true, submittedAt: { $null: true } },
    fields: ['id', 'reviewRound', 'updatedAt'],
    populate: { authorized_users: { fields: ['id'] } },
  } as any)) as Record<string, any>[];
  if (droplets.length === 0) return 0;

  const meta = strapi.db.metadata.get(DROPLET_UID);
  const attrs = meta.attributes as Record<string, any>;
  const table: string = meta.tableName;
  const at: string = attrs.submittedAt.columnName;
  const idCol: string = attrs.id.columnName;
  const link = attrs.submittedBy.joinTable;

  const plans: { id: number; at: string | Date; author: number | null }[] = [];
  for (const d of droplets) {
    const [review] = (await strapi.documents(REVIEW_UID).findMany({
      filters: { droplet: { id: d.id }, round: d.reviewRound },
      fields: ['createdAt'],
      sort: ['createdAt:desc'],
      limit: 1,
    } as any)) as Record<string, any>[];
    const authors = d.authorized_users ?? [];
    plans.push({
      id: Number(d.id),
      at: review?.createdAt ?? d.updatedAt,
      author: authors.length === 1 ? Number(authors[0].id) : null,
    });
  }

  let filled = 0;
  await strapi.db.transaction(async ({ trx }) => {
    for (const p of plans) {
      const count = await trx(table)
        .where(idCol, p.id)
        .whereNull(at)
        .update({ [at]: new Date(p.at) });
      if (!count) continue;
      filled++;
      if (p.author !== null) {
        await trx(link.name).insert({
          [link.joinColumn.name]: p.id,
          [link.inverseJoinColumn.name]: p.author,
        });
      }
    }
  });
  return filled;
}
