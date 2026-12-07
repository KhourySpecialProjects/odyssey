import { getReviewChanges } from "@/lib/requests/reviews";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { authFixtures } from "@/testing/helpers/server-action-auth";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);

const CHANGES = {
  liveCopy: true,
  lessons: [{ id: 1, title: "One", change: "changed" }],
  removed: [{ id: 2, title: "Two" }],
};

const caller = (id: number, roles: Role[] = []) =>
  authFixtures.as({ id, roles });

/** The droplet lookup returns `droplet`; the review-changes route returns CHANGES. */
function arrange(droplet: object | null = {}) {
  mockedFetchAPI.mockImplementation((async (path: string) =>
    path === "/droplets"
      ? droplet === null
        ? []
        : [{ id: 3, inReview: true, authorized_users: [{ id: 5 }], ...droplet }]
      : { data: CHANGES }) as never);
}

const routeCalls = () =>
  mockedFetchAPI.mock.calls.filter(([path]) => path !== "/droplets");

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("getReviewChanges", () => {
  it("returns null for an unauthenticated caller without fetching", async () => {
    mockedRequireRole.mockResolvedValue({
      ok: false,
      error: "unauthenticated",
    } as never);
    expect(await getReviewChanges(3)).toBeNull();
    expect(mockedFetchAPI).not.toHaveBeenCalled();
  });

  it.each([
    ["an author", caller(5), {}, true],
    ["an author with an admin role", caller(5, [Role.SysAdmin]), {}, true],
    [
      "a content editor who is not an author",
      caller(9, [Role.ContentEditor]),
      {},
      true,
    ],
    ["a non-author student", caller(6), {}, false],
    ["a non-author faculty member", caller(6, [Role.Faculty]), {}, false],
    [
      "an editor when the droplet is not in review",
      caller(9, [Role.ContentEditor]),
      { inReview: false },
      false,
    ],
    [
      "an editor when the droplet is missing",
      caller(9, [Role.ContentEditor]),
      null,
      false,
    ],
  ])("%s → allowed: %s", async (_name, user, droplet, allowed) => {
    mockedRequireRole.mockResolvedValue(user);
    arrange(droplet);
    expect(await getReviewChanges(3)).toEqual(allowed ? CHANGES : null);
    expect(routeCalls()).toHaveLength(allowed ? 1 : 0);
  });

  it("reads the custom route with the review, lesson and droplet tags", async () => {
    mockedRequireRole.mockResolvedValue(caller(5));
    arrange();
    await getReviewChanges(3);
    expect(routeCalls()[0]).toEqual([
      "/droplets/3/review-changes",
      {
        flattenResponse: false,
        next: {
          tags: [CACHE_TAGS.review(3), CACHE_TAGS.lesson, CACHE_TAGS.droplets],
          revalidate: 900,
        },
      },
    ]);
  });

  it("returns null when the route fails", async () => {
    mockedRequireRole.mockResolvedValue(caller(5));
    arrange();
    mockedFetchAPI.mockRejectedValueOnce(new Error("boom"));
    expect(await getReviewChanges(3)).toBeNull();
  });
});
