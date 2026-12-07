/**
 * Pagination tests for getUserGroups.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * getUserGroups previously requested a single page of 25. Because its filter
 * is an `$or` across creator/admins/managers/members and the dashboard splits
 * the result by role afterwards, that cap silently dropped groups — a user in
 * 29 groups saw only the alphabetically-first 25, spread across tabs.
 *
 * These tests pin the fetch-all-pages behaviour. The caller is the session
 * user (ODY-503); there is no page option any more.
 */
import { getUserGroups } from "@/lib/requests/groups";
import { getMockedFetchAPI, makeGroup } from "@/lib/testing/mock-helpers";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireRole } from "@/lib/auth/require-role";
import { authFixtures } from "@/testing/helpers/server-action-auth";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));

jest.mock("@/lib/utils", () => ({
  fetchAPI: jest.fn(),
  flattenAttributes: jest.fn((data: unknown) => data),
}));

jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));

const mockedFetchAPI = getMockedFetchAPI();

/** The page size getUserGroups walks with. */
const PAGE_SIZE = 100;

/** Builds `count` distinct groups so concatenation order is observable. */
function makeGroupPage(count: number, startId: number) {
  return Array.from({ length: count }, (_, i) =>
    makeGroup({ id: startId + i, groupName: `Group ${startId + i}` }),
  );
}

/** Reads the `pagination` argument of the nth fetchAPI call. */
function paginationOfCall(n: number) {
  const config = mockedFetchAPI.mock.calls[n][1] as {
    urlParams: { pagination?: { pageSize: number; page: number } };
  };
  return config.urlParams.pagination;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(requireRole).mockResolvedValue(authFixtures.as({ id: 42 }));
});

describe("getUserGroups — pagination", () => {
  it("returns every group when the user has more than one page", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce(makeGroupPage(PAGE_SIZE, 1))
      .mockResolvedValueOnce(makeGroupPage(29, 101));

    const groups = await getUserGroups();

    expect(groups).toHaveLength(PAGE_SIZE + 29);
    expect(mockedFetchAPI).toHaveBeenCalledTimes(2);
    expect(paginationOfCall(0)).toEqual({ pageSize: PAGE_SIZE, page: 1 });
    expect(paginationOfCall(1)).toEqual({ pageSize: PAGE_SIZE, page: 2 });
  });

  it("stops after one request when the first page is short", async () => {
    mockedFetchAPI.mockResolvedValueOnce(makeGroupPage(29, 1));

    const groups = await getUserGroups();

    expect(groups).toHaveLength(29);
    expect(mockedFetchAPI).toHaveBeenCalledTimes(1);
  });

  it("does not cap the result at the old 25-group limit", async () => {
    mockedFetchAPI.mockResolvedValueOnce(makeGroupPage(29, 1));

    const groups = await getUserGroups();

    expect(groups.length).toBeGreaterThan(25);
    expect(groups.map((g) => g.id)).toContain(29);
  });

  it("returns an empty array when the user has no groups", async () => {
    mockedFetchAPI.mockResolvedValueOnce([]);

    await expect(getUserGroups()).resolves.toEqual([]);
    expect(mockedFetchAPI).toHaveBeenCalledTimes(1);
  });

  it("handles a full final page followed by an empty one", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce(makeGroupPage(PAGE_SIZE, 1))
      .mockResolvedValueOnce([]);

    const groups = await getUserGroups();

    expect(groups).toHaveLength(PAGE_SIZE);
    expect(mockedFetchAPI).toHaveBeenCalledTimes(2);
  });

  it("tags every page request for cache invalidation", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce(makeGroupPage(PAGE_SIZE, 1))
      .mockResolvedValueOnce(makeGroupPage(1, 101));

    await getUserGroups();

    expect(mockedFetchAPI).toHaveBeenCalledTimes(2);
    for (const [, config] of mockedFetchAPI.mock.calls) {
      expect((config as { next: { tags: string[] } }).next.tags).toEqual([
        CACHE_TAGS.allGroups,
        CACHE_TAGS.userGroups(42),
      ]);
    }
  });

  // refreshUserGroups invalidates CACHE_TAGS.userGroups(userId). If any page
  // of the list is missing that tag, Refresh would clear some pages and leave
  // others stale, so the per-user tag must be on every request.
  it("scopes the refresh tag to the requesting user on every page", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce(makeGroupPage(PAGE_SIZE, 1))
      .mockResolvedValueOnce(makeGroupPage(PAGE_SIZE, 101))
      .mockResolvedValueOnce(makeGroupPage(3, 201));

    jest.mocked(requireRole).mockResolvedValue(authFixtures.as({ id: 7 }));
    await getUserGroups();

    const tagsPerCall = mockedFetchAPI.mock.calls.map(
      ([, config]) => (config as { next: { tags: string[] } }).next.tags,
    );
    expect(tagsPerCall).toHaveLength(3);
    for (const tags of tagsPerCall) {
      expect(tags).toContain(CACHE_TAGS.userGroups(7));
      expect(tags).not.toContain(CACHE_TAGS.userGroups(42));
    }
  });

  it("applies the role filter on every page", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce(makeGroupPage(PAGE_SIZE, 1))
      .mockResolvedValueOnce(makeGroupPage(1, 101));

    await getUserGroups();

    for (const [, config] of mockedFetchAPI.mock.calls) {
      const { filters } = (
        config as { urlParams: { filters: { $or: unknown[] } } }
      ).urlParams;
      expect(filters.$or).toEqual([
        { creator: { id: { $eq: 42 } } },
        { admins: { id: { $eq: 42 } } },
        { managers: { id: { $eq: 42 } } },
        { members: { id: { $eq: 42 } } },
      ]);
    }
  });
});
