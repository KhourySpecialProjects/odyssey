export default {
  routes: [
    {
      method: 'GET',
      path: '/droplets/:id/review-changes',
      handler: 'custom-droplet.reviewChanges',
      config: { policies: ['global::service-token-only'] },
    },
    {
      method: 'POST',
      path: '/droplets/:id/publish-edit',
      handler: 'custom-droplet.publishEdit',
    },
    {
      method: 'POST',
      path: '/droplets/:id/submit-review',
      handler: 'custom-droplet.submitReview',
    },
    {
      method: 'POST',
      path: '/droplets/:id/withdraw-review',
      handler: 'custom-droplet.withdrawReview',
    },
    {
      method: 'POST',
      path: '/droplets/:id/send-feedback',
      handler: 'custom-droplet.sendFeedback',
    },
    {
      method: 'POST',
      path: '/droplets/:id/publish-review',
      handler: 'custom-droplet.publishReview',
    },
    {
      method: 'POST',
      path: '/droplets/:id/deep-delete',
      handler: 'custom-droplet.deepDelete',
    },
  ],
};
