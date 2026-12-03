import { generateBadgeOptions } from "@/lib/actions/badge-options";
import { requireRole } from "@/lib/auth/require-role";
import {
  generateEmblemOptions,
  redrawEmblem,
  type EmblemOption,
} from "@/lib/badges/generate";
import { BADGE_ERROR_COPY } from "@/lib/badges/options";
import { BADGE_MODEL, BADGE_PROMPT_VERSION } from "@/lib/badges/prompt";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { checkRateLimit } from "@/lib/import/rate-limiter";
import {
  getBadgeOptions,
  getPickedBadges,
  saveBadgeOptions,
} from "@/lib/requests/droplet-badge";
import { REVIEW_FROZEN_MESSAGE } from "@/lib/review-roles";
import { fetchAPI } from "@/lib/utils";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("@/lib/requests/droplet-badge");
jest.mock("@/lib/import/rate-limiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("@/lib/badges/generate", () => ({
  ...jest.requireActual("@/lib/badges/generate"),
  badgeClient: jest.fn(() => ({})),
  generateEmblemOptions: jest.fn(),
  redrawEmblem: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedGenerate = jest.mocked(generateEmblemOptions);
const mockedRedraw = jest.mocked(redrawEmblem);
const mockedRate = jest.mocked(checkRateLimit);
const mockedGetOptions = jest.mocked(getBadgeOptions);
const mockedGetPicked = jest.mocked(getPickedBadges);
const mockedSave = jest.mocked(saveBadgeOptions);

const NAME = "Secret Droplet Name";
const svg = (n: number) =>
  `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${n}"/></svg>`;
const generated: EmblemOption[] = [1, 2, 3].map((n) => ({
  title: `Title ${n}`,
  emblemSvg: svg(n),
  idea: `idea ${n}`,
}));
const usage = { calls: 4, inputTokens: 100, outputTokens: 50 };
const stored = (...ns: number[]) =>
  ns.map((n) => ({ id: n, title: `Title ${n}`, emblemSvg: svg(n) }));
const saved = (...ns: number[]) =>
  ns.map((n) => ({ ...stored(n)[0], documentId: `doc${n}` }));

const routeDroplet = (inReview = false, authors = [7]) =>
  mockedFetchAPI.mockResolvedValue([
    {
      name: NAME,
      description: "d",
      inReview,
      authorized_users: authors.map((id) => ({ id })),
      tags: [{ name: "sql" }],
      lessons: [{ name: "L1" }],
    },
  ]);

const author = (roles: Role[] = [Role.ContentCreator]) =>
  authFixtures.as({ id: 7, roles });
const conflict = { ok: false, error: "conflict" } as const;
const noneSaved = { ok: true as const, data: [] };

let info: jest.SpyInstance;
const env = { ...process.env };

beforeEach(() => {
  jest.resetAllMocks();
  process.env.ENABLE_BADGE_AI = "true";
  process.env.ANTHROPIC_API_KEY = "test";
  info = jest.spyOn(console, "info").mockImplementation(() => {});
  routeDroplet();
  mockedRequireRole.mockResolvedValue(author());
  mockedGetOptions.mockResolvedValue(noneSaved);
  mockedGetPicked.mockResolvedValue(noneSaved);
  mockedRate.mockReturnValue({ allowed: true });
  mockedGenerate.mockResolvedValue({ options: generated, usage });
  mockedSave.mockResolvedValue({ ok: true, data: saved(1, 2, 3) });
});

afterEach(() => {
  process.env = { ...env };
  info.mockRestore();
});

describeServerActionAuth("generateBadgeOptions", {
  requireRole: mockedRequireRole,
  invoke: () => generateBadgeOptions(1),
  mutations: () => [mockedGenerate, mockedSave],
  denial: {
    kind: "owner",
    nonOwner: authFixtures.as({ id: 99, roles: [Role.ContentEditor] }),
    arrange: () => void routeDroplet(),
  },
  authorized: {
    as: author(),
    arrange: () => void routeDroplet(),
    expect: (r) => expect(r).toMatchObject({ ok: true }),
  },
  expectDenied: (r, code) =>
    expect(r).toEqual({
      ok: false,
      error: code === "unauthenticated" ? "unauthorized" : code,
    }),
});

describe("generateBadgeOptions", () => {
  it.each([0, -1, 1.5])("refuses id %s without any fetch", async (id) => {
    expect(await generateBadgeOptions(id)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(mockedFetchAPI).not.toHaveBeenCalled();
  });

  it.each([
    [
      "a non-author Faculty member",
      authFixtures.as({ id: 9, roles: [Role.Faculty] }),
      "forbidden",
    ],
    ["a non-author System Admin", authFixtures.admin(9), undefined],
  ])("%s", async (_n, who, error) => {
    mockedRequireRole.mockResolvedValue(who);
    const r = await generateBadgeOptions(1);
    expect(r.ok).toBe(!error);
  });

  it("refuses a droplet missing from Strapi; a failed read is unavailable", async () => {
    mockedFetchAPI.mockResolvedValue([]);
    expect(await generateBadgeOptions(1)).toEqual({
      ok: false,
      error: "forbidden",
    });
    mockedFetchAPI.mockRejectedValue(new Error("down"));
    expect(await generateBadgeOptions(1)).toEqual({
      ok: false,
      error: "unavailable",
    });
  });

  it("reads the droplet whose id was passed", async () => {
    await generateBadgeOptions(42);
    expect(mockedFetchAPI.mock.calls[0][1]).toMatchObject({
      urlParams: { filters: { id: { $eq: 42 } } },
      cache: "no-store",
    });
    expect(mockedGenerate.mock.calls[0][0]).toMatchObject({ id: 42 });
  });

  it("returns stored options as id, title and svg only, even in review", async () => {
    routeDroplet(true);
    mockedGetOptions.mockResolvedValue({
      ok: true,
      data: saved(1, 2) as never,
    });
    const r = await generateBadgeOptions(1);
    expect(r).toEqual({ ok: true, options: stored(1, 2) });
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(mockedRate).not.toHaveBeenCalled();
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it("regenerate asks for a new set and saves with model and prompt version", async () => {
    mockedGetOptions.mockResolvedValue({ ok: true, data: stored(8, 9) });
    const r = await generateBadgeOptions(1, { regenerate: true });
    expect(mockedGenerate.mock.calls[0][1]).toMatchObject({
      regenerate: true,
    });
    expect(mockedSave).toHaveBeenCalledWith({
      dropletId: 1,
      userId: 7,
      options: generated.map((o) => ({
        title: o.title,
        emblemSvg: o.emblemSvg,
        model: BADGE_MODEL,
        promptVersion: BADGE_PROMPT_VERSION,
      })),
    });
    expect(r).toEqual({ ok: true, options: stored(1, 2, 3) });
  });

  it("reads stored options and picks past the cache", async () => {
    await generateBadgeOptions(1);
    expect(mockedGetOptions).toHaveBeenCalledWith(1, { fresh: true });
    expect(mockedGetPicked).toHaveBeenCalledWith([1], { fresh: true });
  });

  it("still regenerates when the stored read fails", async () => {
    mockedGetOptions.mockResolvedValue({ ok: false, error: "failed" });
    await generateBadgeOptions(1, { regenerate: true });
    expect(mockedGenerate.mock.calls[0][1]).toMatchObject({ regenerate: true });
  });

  it("an empty generation is unavailable and saves nothing", async () => {
    mockedGenerate.mockResolvedValue({ options: [], usage });
    expect(await generateBadgeOptions(1, { regenerate: true })).toEqual({
      ok: false,
      error: "unavailable",
    });
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it("a picked badge is already_picked with no generation", async () => {
    mockedGetPicked.mockResolvedValue({
      ok: true,
      data: [{ dropletId: 1, title: "t", emblemSvg: svg(1) }],
    });
    expect(await generateBadgeOptions(1)).toEqual({
      ok: false,
      error: "already_picked",
    });
    expect(mockedGenerate).not.toHaveBeenCalled();
  });

  it.each([
    ["an author", () => author()],
    ["a non-author System Admin", () => authFixtures.admin(9)],
  ])("refuses %s's regenerate in review", async (_who, caller) => {
    routeDroplet(true);
    mockedRequireRole.mockResolvedValue(caller());
    expect(await generateBadgeOptions(1, { regenerate: true })).toEqual({
      ok: false,
      error: "in_review",
    });
    expect(BADGE_ERROR_COPY.in_review).toBe(REVIEW_FROZEN_MESSAGE);
    expect(mockedGenerate).not.toHaveBeenCalled();
  });

  it.each([
    ["flag unset", () => delete process.env.ENABLE_BADGE_AI],
    ["key unset", () => delete process.env.ANTHROPIC_API_KEY],
  ])("%s is unavailable and uses no rate-limit slot", async (_n, unset) => {
    unset();
    expect(await generateBadgeOptions(1)).toEqual({
      ok: false,
      error: "unavailable",
    });
    expect(mockedRate).not.toHaveBeenCalled();
  });

  it("a spent rate limit is rate_limited and skips the generator", async () => {
    mockedRate.mockReturnValue({ allowed: false, retryAfterMs: 1 });
    expect(await generateBadgeOptions(1)).toEqual({
      ok: false,
      error: "rate_limited",
    });
    expect(mockedRate).toHaveBeenCalledWith(
      "user7@northeastern.edu",
      [Role.ContentCreator],
      "badge",
    );
    expect(mockedGenerate).not.toHaveBeenCalled();
  });

  it("a failed save is unavailable", async () => {
    mockedSave.mockResolvedValue({ ok: false, error: "failed" });
    expect(await generateBadgeOptions(1)).toEqual({
      ok: false,
      error: "unavailable",
    });
  });

  describe("409", () => {
    const solo = (...results: unknown[]) => {
      mockedSave.mockReset();
      mockedSave.mockResolvedValueOnce(conflict);
      for (const r of results) mockedSave.mockResolvedValueOnce(r as never);
    };
    const redrawn = {
      emblemSvg: svg(20),
      usage: { calls: 1, inputTokens: 5, outputTokens: 5 },
    };

    it("redraws the one colliding option and saves all 3", async () => {
      solo(
        { ok: true, data: saved(1) },
        conflict,
        { ok: true, data: saved(3) },
        {
          ok: true,
          data: saved(1, 20, 3),
        },
      );
      mockedRedraw.mockResolvedValue(redrawn);
      const r = await generateBadgeOptions(1);
      expect(mockedRedraw).toHaveBeenCalledTimes(1);
      expect(mockedRedraw.mock.calls[0][1]).toBe("idea 2");
      const last = mockedSave.mock.calls.at(-1)![0].options;
      expect(last.map((o) => o.emblemSvg)).toEqual([svg(1), svg(20), svg(3)]);
      expect(r).toMatchObject({ ok: true });
    });

    it("saves only the survivors when the redraw collides too", async () => {
      solo(
        { ok: true, data: saved(1) },
        conflict,
        { ok: true, data: saved(3) },
        conflict,
        {
          ok: true,
          data: saved(1, 3),
        },
      );
      mockedRedraw.mockResolvedValue(redrawn);
      const r = await generateBadgeOptions(1);
      const last = mockedSave.mock.calls.at(-1)![0].options;
      expect(last.map((o) => o.emblemSvg)).toEqual([svg(1), svg(3)]);
      expect(r).toEqual({ ok: true, options: stored(1, 3) });
    });

    it.each([
      [
        "a pick raced in",
        [{ dropletId: 1, title: "t", emblemSvg: svg(1) }],
        "already_picked",
      ],
      ["no pick", [], "unavailable"],
    ])("every probe conflicting with %s", async (_n, pick, error) => {
      solo(conflict, conflict, conflict);
      mockedRedraw.mockResolvedValue({ emblemSvg: null, usage });
      mockedGetPicked.mockResolvedValueOnce(noneSaved).mockResolvedValue({
        ok: true,
        data: pick as never,
      });
      expect(await generateBadgeOptions(1)).toEqual({ ok: false, error });
    });
  });

  it("logs one line with tokens and outcome, and no droplet text or svg", async () => {
    await generateBadgeOptions(1);
    expect(info).toHaveBeenCalledTimes(1);
    const line = String(info.mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({
      event: "badge_options",
      dropletId: 1,
      userId: 7,
      calls: 4,
      inputTokens: 100,
      outputTokens: 50,
      saved: 3,
      outcome: "saved",
    });
    expect(line).not.toContain(NAME);
    expect(line).not.toContain("<svg");
  });
});
