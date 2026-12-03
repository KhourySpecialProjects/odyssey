const WEBHOOK_URL = 'https://hooks.slack.test/odyssey';

/**
 * Counts Slack webhook sends by spying on global fetch (lib/slack.ts uses it).
 * Call once at the top of a describe/test file; it installs beforeEach and
 * afterEach hooks.
 *
 * lib/slack.ts sends whenever SLACK_WEBHOOK_URL is set. The test boot sets no
 * webhook, so nothing reaches the network outside this helper: the URL is set
 * in beforeEach and deleted in afterEach.
 */
function useSlackSpy() {
  const state = { spy: null, previousWebhookUrl: undefined };

  beforeEach(() => {
    state.previousWebhookUrl = process.env.SLACK_WEBHOOK_URL;
    process.env.SLACK_WEBHOOK_URL = WEBHOOK_URL;
    state.spy = jest.spyOn(global, 'fetch').mockImplementation(async () => ({
      ok: true,
      status: 200,
      text: async () => '',
    }));
  });

  afterEach(() => {
    if (state.previousWebhookUrl === undefined)
      delete process.env.SLACK_WEBHOOK_URL;
    else process.env.SLACK_WEBHOOK_URL = state.previousWebhookUrl;
    state.spy.mockRestore();
  });

  return {
    /** Parsed JSON payloads sent to the Slack webhook so far in this test. */
    sends: () =>
      state.spy.mock.calls
        .filter(([url]) => url === WEBHOOK_URL)
        .map(([, init]) => JSON.parse(init.body)),
    /** Reset the count mid-test, e.g. after creating fixtures. */
    reset: () => state.spy.mockClear(),
  };
}

module.exports = { useSlackSpy, WEBHOOK_URL };
