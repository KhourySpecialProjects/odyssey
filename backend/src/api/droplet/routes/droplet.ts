/**
 * droplet router
 */

import { factories } from '@strapi/strapi';

// inReview, submittedAt and submittedBy change only through the review routes.
const rejectReviewFields = async (ctx: any, next: () => Promise<unknown>) => {
  const data = ctx.request.body?.data;
  const has = (key: string) =>
    data && typeof data === 'object' && Object.prototype.hasOwnProperty.call(data, key);
  const message = has('inReview')
    ? 'inReview can only change through the review routes.'
    : has('submittedAt') || has('submittedBy')
      ? 'submittedAt and submittedBy are set by the review routes.'
      : null;
  if (message) {
    ctx.status = 400;
    ctx.body = {
      data: null,
      error: { status: 400, name: 'BadRequestError', message, details: {} },
    };
    return;
  }
  return next();
};

export default factories.createCoreRouter('api::droplet.droplet', {
  config: { update: { middlewares: [rejectReviewFields] } },
});
