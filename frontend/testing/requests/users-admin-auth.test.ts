// ODY-509: auth for the user directory, account lookups and admin analytics.
import {
  fetchUserCards,
  resolveEmailsToUserIds,
  searchAuthorizedUsers,
} from "@/lib/requests/authorized-user";
import { getAdminDashboardStats } from "@/lib/requests/admin-stats";
import { getRetentionData } from "@/lib/requests/analytics";
import { getDropletAnalytics } from "@/lib/requests/droplet-analytics";
import { getAuthorizedUsersByEmails } from "@/lib/requests/authorized-user-server";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { fetchEnrollmentMetadata } from "@/lib/requests/enrollment-server";
import { fetchLessonScrollDepth } from "@/lib/requests/posthog";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { authFixtures } from "@/testing/helpers/server-action-auth";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("@/lib/requests/enrollment-server", () => ({
  fetchEnrollmentMetadata: jest.fn(),
}));
jest.mock("@/lib/requests/posthog", () => ({
  fetchLessonScrollDepth: jest.fn(),
}));
jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUsersByEmails: jest.fn(),
  countAuthorizedUsers: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedEnrollments = jest.mocked(fetchEnrollmentMetadata);
const mockedScroll = jest.mocked(fetchLessonScrollDepth);
const mockedByEmails = jest.mocked(getAuthorizedUsersByEmails);
const META = { data: [], meta: { pagination: { total: 0 } } } as never;

beforeEach(() => {
  jest.resetAllMocks();
  mockedEnrollments.mockResolvedValue(META);
  mockedScroll.mockResolvedValue(new Map());
});

describe.each([
  ["getAdminDashboardStats", () => getAdminDashboardStats()],
  ["getRetentionData", () => getRetentionData()],
])("%s (System Admin only)", (_name, invoke) => {
  it.each([
    ["signed out", authFixtures.loggedOut(), "unauthenticated"],
    ["a non-admin", authFixtures.wrongRole(), "forbidden"],
  ])("refuses %s before any read", async (_label, gate, code) => {
    mockedRequireRole.mockResolvedValue(gate);

    await expect(invoke()).rejects.toThrow(code);

    expect(mockedRequireRole).toHaveBeenCalledWith([Role.SysAdmin]);
    expect(mockedEnrollments).not.toHaveBeenCalled();
    expect(mockedFetchAPI).not.toHaveBeenCalled();
  });

  it("answers a System Admin", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin());
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ meta: { pagination: { total: 0 } } }),
    }) as never;

    await expect(invoke()).resolves.toBeDefined();
  });
});

describe("getDropletAnalytics (System Admin or an author)", () => {
  const droplet = (authors: number[]) =>
    mockedFetchAPI.mockResolvedValue([
      {
        authorized_users: authors.map((id) => ({ id })),
        lessons: [{ id: 5, name: "L1" }],
      },
    ] as never);

  it.each([["signed out", authFixtures.loggedOut(), "unauthenticated"]])(
    "refuses %s",
    async (_label, gate, code) => {
      mockedRequireRole.mockResolvedValue(gate);
      await expect(getDropletAnalytics(1)).rejects.toThrow(code);
      expect(mockedFetchAPI).not.toHaveBeenCalled();
    },
  );

  it("refuses a signed-in user who isn't an author, with no analytics read", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 9 }));
    droplet([7]);
    await expect(getDropletAnalytics(1)).rejects.toThrow("forbidden");
    expect(mockedEnrollments).not.toHaveBeenCalled();
    expect(mockedScroll).not.toHaveBeenCalled();
  });

  it.each([
    ["an author", authFixtures.as({ id: 7 })],
    ["a System Admin", authFixtures.admin(1)],
  ])("answers %s, with lessons read from Strapi", async (_label, gate) => {
    mockedRequireRole.mockResolvedValue(gate);
    droplet([7]);

    const result = await getDropletAnalytics(1);

    expect(result.lessonCompletion).toEqual([{ name: "L1", count: 0 }]);
    expect(mockedScroll).toHaveBeenCalledWith(1, [5]);
  });

  it.each([["1 OR 1=1"], [1.5], [-1], [0], [NaN]])(
    "rejects the id %p before Strapi or PostHog",
    async (id) => {
      mockedRequireRole.mockResolvedValue(authFixtures.admin());

      await expect(getDropletAnalytics(id as number)).rejects.toThrow(
        "invalid_input",
      );

      expect(mockedFetchAPI).not.toHaveBeenCalled();
      expect(mockedScroll).not.toHaveBeenCalled();
    },
  );
});

describe.each([
  ["searchAuthorizedUsers", () => searchAuthorizedUsers("jo")],
  ["fetchUserCards", () => fetchUserCards([1])],
])("%s (any signed-in user)", (_name, invoke) => {
  it("refuses a signed-out caller", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    await expect(invoke()).rejects.toThrow("User not authenticated");
    expect(mockedFetchAPI).not.toHaveBeenCalled();
    expect(mockedRequireRole).toHaveBeenCalledWith([]);
  });

  it("reads a fixed, narrow query for a signed-in user", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 3 }));
    mockedFetchAPI.mockResolvedValue([]);
    await invoke();
    const params = mockedFetchAPI.mock.calls[0][1]?.urlParams as {
      fields: string[];
      populate?: unknown;
    };
    expect(params.populate).toBeUndefined();
    expect(params.fields).not.toContain("isEnabled");
  });
});

it("fetchUserCards never selects emails, so ids can't rebuild the directory", async () => {
  mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 3 }));
  mockedFetchAPI.mockResolvedValue([]);
  await fetchUserCards([1]);
  const params = mockedFetchAPI.mock.calls[0][1]?.urlParams as {
    fields: string[];
  };
  expect(params.fields).not.toContain("email");
});

describe("search and card inputs are validated", () => {
  beforeEach(() => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 3 }));
    mockedFetchAPI.mockResolvedValue([]);
  });

  it.each([[""], ["   "], ["x".repeat(101)]])(
    "searchAuthorizedUsers ignores %p",
    async (query) => {
      expect(await searchAuthorizedUsers(query)).toEqual([]);
      expect(mockedFetchAPI).not.toHaveBeenCalled();
    },
  );

  it.each([
    [[]],
    [[1.5]],
    [[-2]],
    [Array.from({ length: 201 }, (_, i) => i + 1)],
  ])("fetchUserCards ignores %p", async (ids) => {
    expect(await fetchUserCards(ids as number[])).toEqual([]);
    expect(mockedFetchAPI).not.toHaveBeenCalled();
  });
});

describe("resolveEmailsToUserIds (provisioning roles only)", () => {
  it("refuses a signed-out caller and a plain User, creating nothing", async () => {
    for (const gate of [authFixtures.loggedOut(), authFixtures.wrongRole()]) {
      mockedRequireRole.mockResolvedValue(gate);
      await expect(resolveEmailsToUserIds(["a@b.co"])).rejects.toThrow();
    }
    expect(mockedRequireRole).toHaveBeenCalledWith([
      Role.SysAdmin,
      Role.Faculty,
      Role.ContentCreator,
    ]);
    expect(mockedByEmails).not.toHaveBeenCalled();
  });

  it.each([
    [["not-an-email"]],
    [["ok@b.co", "x@y"]],
    [Array.from({ length: 201 }, (_, i) => `u${i}@b.co`)],
  ])("rejects the list %p before looking anyone up", async (emails) => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin());
    await expect(resolveEmailsToUserIds(emails)).rejects.toThrow(
      "invalid_input",
    );
    expect(mockedByEmails).not.toHaveBeenCalled();
  });

  it("returns ids for known emails without creating accounts", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin());
    mockedByEmails.mockResolvedValue([{ id: 4, email: "a@b.co" }]);
    expect(await resolveEmailsToUserIds(["a@b.co"])).toEqual([4]);
  });
});
