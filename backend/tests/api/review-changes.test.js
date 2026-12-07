const request = require('supertest');
const { setupStrapi, teardownStrapi } = require('../helpers/strapi');
const { createFullAccessToken } = require('../helpers/api-token');
const { DROPLET_UID, LESSON_UID, dropletData, lessonData } = require('../helpers/fixtures');

let strapi;
let token;

beforeAll(async () => {
  strapi = await setupStrapi();
  token = await createFullAccessToken(strapi);
});

afterAll(async () => {
  await teardownStrapi();
});

const text = (t) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] });
const lesson = (name, orderIndex, body, overrides = {}) =>
  strapi.documents(LESSON_UID).create({
    data: lessonData({ name, orderIndex, blocksVersion: 'v2', blocksV2: text(body), ...overrides }),
  });
const get = (ref, query = '') =>
  request(strapi.server.httpServer)
    .get(`/api/droplets/${ref}/review-changes${query}`)
    .set({ Authorization: `Bearer ${token}` });

/** A live droplet with lessons A, B, C and an [EDIT] draft whose lessons come from `draftOf`. */
async function setup(draftOf) {
  const live = [await lesson('A', 0, 'a'), await lesson('B', 1, 'b'), await lesson('C', 2, 'c')];
  const original = await strapi.documents(DROPLET_UID).create({
    data: dropletData({ status: 'published', lessons: live.map((l) => l.documentId) }),
  });
  const drafts = [];
  for (const spec of draftOf(live)) {
    drafts.push(await lesson(spec.name, spec.order, spec.body, spec.from ? { originalLessonId: spec.from.id } : {}));
  }
  const draft = await strapi.documents(DROPLET_UID).create({
    data: dropletData({
      status: 'edit',
      originalDropletId: original.id,
      lessons: drafts.map((l) => l.documentId),
    }),
  });
  return { original, draft, live, drafts };
}

describe('GET /droplets/:id/review-changes', () => {
  it('marks every lesson of a new droplet as added', async () => {
    const l = await lesson('Only', 0, 'x');
    const draft = await strapi.documents(DROPLET_UID).create({
      data: dropletData({ lessons: [l.documentId] }),
    });

    const res = await get(draft.id);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      liveCopy: false,
      lessons: [{ id: l.id, title: 'Only', change: 'added' }],
      removed: [],
    });
  });

  it('reports changed, unchanged, added and removed lessons in draft order', async () => {
    const { draft, live, drafts } = await setup((l) => [
      { name: 'A', order: 0, body: 'a', from: l[0] },
      { name: 'B edited', order: 1, body: 'b2', from: l[1] },
      { name: 'New', order: 2, body: 'n' },
    ]);

    const res = await get(draft.documentId);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      liveCopy: true,
      lessons: [
        { id: drafts[0].id, title: 'A', change: 'unchanged' },
        { id: drafts[1].id, title: 'B edited', change: 'changed' },
        { id: drafts[2].id, title: 'New', change: 'added' },
      ],
      removed: [{ id: live[2].id, title: 'C' }],
    });
  });

  it('treats a pure reorder as unchanged and writes nothing', async () => {
    const { draft, original } = await setup((l) => [
      { name: 'C', order: 0, body: 'c', from: l[2] },
      { name: 'A', order: 1, body: 'a', from: l[0] },
      { name: 'B', order: 2, body: 'b', from: l[1] },
    ]);
    const before = await strapi.documents(DROPLET_UID).findOne({ documentId: original.documentId });

    const res = await get(draft.id);

    expect(res.body.data.lessons.map((x) => x.change)).toEqual(['unchanged', 'unchanged', 'unchanged']);
    expect(res.body.data.removed).toEqual([]);
    const after = await strapi.documents(DROPLET_UID).findOne({ documentId: original.documentId });
    expect(after.updatedAt).toBe(before.updatedAt);
  });

  it('says liveCopy false when the original is gone', async () => {
    const { draft, original } = await setup((l) => [{ name: 'A', order: 0, body: 'a', from: l[0] }]);
    await strapi.documents(DROPLET_UID).delete({ documentId: original.documentId });

    const res = await get(draft.id);

    expect(res.body.data).toMatchObject({ liveCopy: false, removed: [] });
    expect(res.body.data.lessons.map((x) => x.change)).toEqual(['added']);
  });

  it.each([
    ['a missing draft', '999999', '', 404],
    ['a malformed id', 'bad-id', '', 404],
    ['a query key', null, '?x=1', 400],
  ])('answers %s', async (_label, ref, query, status) => {
    const l = await lesson('Q', 0, 'q');
    const draft = await strapi.documents(DROPLET_UID).create({ data: dropletData({ lessons: [l.documentId] }) });

    expect((await get(ref ?? draft.id, query)).status).toBe(status);
  });

  it('refuses a request with no token', async () => {
    const res = await request(strapi.server.httpServer).get('/api/droplets/1/review-changes');
    expect([401, 403]).toContain(res.status);
  });

  it('stays token-only even if the Public role is granted the action', async () => {
    const permissions = strapi.documents('plugin::users-permissions.permission');
    const role = await strapi
      .documents('plugin::users-permissions.role')
      .findFirst({ filters: { type: 'public' } });
    const grant = await permissions.create({
      data: { action: 'api::droplet.custom-droplet.reviewChanges', role: role.documentId },
    });
    try {
      const res = await request(strapi.server.httpServer).get('/api/droplets/1/review-changes');
      expect(res.status).toBe(403);
    } finally {
      await permissions.delete({ documentId: grant.documentId });
    }
  });
});
