// Auth tests for the four AI import actions (ODY-504). Each spends Anthropic
// credit, so a denied caller must not reach the SDK, and rate limiting stays.
import Anthropic from "@anthropic-ai/sdk";
import { requireRole } from "@/lib/auth/require-role";
import { CONTENT_CREATING_ROLES } from "@/lib/auth/content-roles";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { checkRateLimit } from "@/lib/import/rate-limiter";
import { autoFormatSlides } from "@/lib/actions/auto-format-slides";
import { customPromptAI } from "@/lib/import/custom-prompt-ai";
import { expandLessonContent } from "@/lib/import/expand-with-ai";
import { splitTextWithAI } from "@/lib/import/split-with-ai";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@anthropic-ai/sdk");
jest.mock("@/lib/import/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  formatRateLimitError: jest.fn(() => "Rate limit reached."),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedCheckRateLimit = jest.mocked(checkRateLimit);
const create = jest.fn();
const sdk = jest.mocked(Anthropic);

const creator = authFixtures.as({
  id: 7,
  email: "creator@test.com",
  roles: [AuthorizedUserRoleTitle.ContentCreator],
});

const originalKey = process.env.ANTHROPIC_API_KEY;

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  create.mockReset();
  create.mockResolvedValue({ content: [{ type: "text", text: "[]" }] });
  sdk.mockImplementation(
    () => ({ messages: { create } }) as unknown as Anthropic,
  );
  mockedCheckRateLimit.mockReset();
  mockedCheckRateLimit.mockReturnValue({ allowed: true });
});

afterAll(() => {
  process.env.ANTHROPIC_API_KEY = originalKey;
});

/** The mocks a denied caller must never reach. */
const anthropicCalls = () => [sdk, create];

/** Turns a throwing action into `{ error }`, so one shape covers all four. */
async function errorOf(run: () => Promise<unknown>): Promise<unknown> {
  try {
    return await run();
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const expectError = (result: unknown) =>
  expect(result).toEqual({ error: expect.any(String) });

const actions: Array<[string, () => Promise<unknown>]> = [
  ["autoFormatSlides", () => autoFormatSlides([])],
  ["customPromptAI", () => customPromptAI("t", "full", "sel", "shorten")],
  ["expandLessonContent", () => expandLessonContent("t", "- a\n- b")],
  [
    "splitTextWithAI",
    () => splitTextWithAI("--- Page 1 ---\nhello", "pdf", "f.pdf"),
  ],
];

for (const [name, run] of actions) {
  describeServerActionAuth(name, {
    requireRole: mockedRequireRole,
    invoke: () => errorOf(run),
    mutations: () => anthropicCalls(),
    denial: { kind: "role", roles: CONTENT_CREATING_ROLES },
    authorized: {
      as: creator,
      expect: () => expect(create).toHaveBeenCalled(),
    },
    // customPromptAI / expandLessonContent return `{ result|expanded, error }`.
    expectDenied: (result) =>
      expect(result).toEqual(
        expect.objectContaining({ error: expect.any(String) }),
      ),
  });

  describe(`${name} rate limit`, () => {
    it("still refuses an allowed role over its limit, before calling Anthropic", async () => {
      mockedRequireRole.mockResolvedValue(creator);
      mockedCheckRateLimit.mockReturnValue({
        allowed: false,
        retryAfterMs: 1000,
      });

      expect(await errorOf(run)).toEqual(
        expect.objectContaining({ error: expect.any(String) }),
      );
      expect(mockedCheckRateLimit).toHaveBeenCalledWith(
        "creator@test.com",
        [AuthorizedUserRoleTitle.ContentCreator],
        expect.any(String),
      );
      expect(sdk).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    });
  });
}
