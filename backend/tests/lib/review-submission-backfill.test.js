const { setupStrapi, teardownStrapi } = require('../helpers/strapi');
const {
  DROPLET_UID,
  USER_UID,
  REVIEW_UID,
  dropletData,
  userData,
  reviewData,
} = require('../helpers/fixtures');

let strapi;
let backfillReviewSubmissions;

beforeAll(async () => {
  strapi = await setupStrapi();
  ({ backfillReviewSubmissions } = require('../../dist/src/lib/review-submission-backfill'));
});

afterAll(async () => {
  await teardownStrapi();
});

const users = (n) =>
  Promise.all(Array.from({ length: n }, () => strapi.documents(USER_UID).create({ data: userData() })));
const make = async ({ inReview = true, authors = 0 } = {}) => {
  const a = await users(authors);
  return strapi.documents(DROPLET_UID).create({
    data: dropletData({ inReview, authorized_users: a.map((u) => u.documentId) }),
  });
};
const read = (documentId) =>
  strapi.documents(DROPLET_UID).findOne({
    documentId,
    populate: { submittedBy: { fields: ['id'] } },
  });

describe('backfillReviewSubmissions', () => {
  it('uses the newest review of the current round, else updatedAt, and never moves updatedAt', async () => {
    const withReview = await make();
    const review = await strapi.documents(REVIEW_UID).create({
      data: reviewData({
        key: `${withReview.id}:1:${withReview.reviewRound}`,
        round: withReview.reviewRound,
        droplet: withReview.documentId,
      }),
    });
    const bare = await make();
    const beforeA = await read(withReview.documentId);
    const beforeB = await read(bare.documentId);

    expect(await backfillReviewSubmissions()).toBeGreaterThanOrEqual(2);

    const a = await read(withReview.documentId);
    const b = await read(bare.documentId);
    expect(new Date(a.submittedAt).getTime()).toBe(new Date(review.createdAt).getTime());
    expect(new Date(b.submittedAt).getTime()).toBe(new Date(beforeB.updatedAt).getTime());
    expect(a.updatedAt).toBe(beforeA.updatedAt);
    expect(b.updatedAt).toBe(beforeB.updatedAt);
  });

  it.each([
    [1, true],
    [2, false],
  ])('with %i author(s) submittedBy set is %s', async (authors, set) => {
    const d = await make({ authors });
    await backfillReviewSubmissions();
    const row = await read(d.documentId);
    expect(row.submittedAt).toBeTruthy();
    expect(Boolean(row.submittedBy)).toBe(set);
  });

  it('leaves droplets not in review or already stamped, and a second run returns 0', async () => {
    const idle = await make({ inReview: false });
    const stamped = await make();
    await strapi.db.transaction(() =>
      strapi.db.query(DROPLET_UID).updateMany({
        where: { id: stamped.id },
        data: { submittedAt: new Date('2020-01-01T00:00:00.000Z') },
      }),
    );

    await backfillReviewSubmissions();

    expect((await read(idle.documentId)).submittedAt).toBeNull();
    expect(new Date((await read(stamped.documentId)).submittedAt).toISOString()).toBe(
      '2020-01-01T00:00:00.000Z',
    );
    expect(await backfillReviewSubmissions()).toBe(0);
  });
});
