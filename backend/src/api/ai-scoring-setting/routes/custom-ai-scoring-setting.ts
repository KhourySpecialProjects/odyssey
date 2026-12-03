// The editable Score with AI prompt text (ODY-898); the caps stay admin-only.
// Only the Next.js server's API token may call it: the saver's id comes in the body (ODY-915), set from the verified session.
const config = { policies: ['global::service-token-only'] };

export default {
  routes: [
    {
      method: 'POST',
      path: '/ai-scoring-setting/prompt',
      handler: 'custom-ai-scoring-setting.savePrompt',
      config,
    },
  ],
};
