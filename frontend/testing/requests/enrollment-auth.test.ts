// Auth tests for the enrollment write actions (ODY-507): every write loads the
// enrollment and checks it belongs to the caller, so one user can't change
// another user's progress.
import {
  changeEnrollmentRating,
  createEnrollment,
  createEnrollmentFromEmail,
  deleteEnrollment,
  getCompletedDropletsForUser,
  recordMissingCompletion,
  updateCompletionDate,
  updateEnrollmentFirstTime,
  updateViewedLessons,
} from "@/lib/requests/enrollment";
import { togglePlaylistEnrollment } from "@/lib/requests/playlist-enrollment";
import {
  getEnrollByID,
  getEnrollmentByUserAndDroplet,
  getEnrollmentsByAuthorizedUser,
} from "@/lib/requests/enrollment-server";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user-server";
import { requireRole } from "@/lib/auth/require-role";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { fetchAPI } from "@/lib/utils";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import {
  makeEmptyResponse,
  makeFetchResponse,
  mockGlobalFetch,
} from "@/lib/testing/mock-helpers";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
}));
// Keep the real putEnrollment (it is the write); stub only the reads.
jest.mock("@/lib/requests/enrollment-server", () => ({
  ...jest.requireActual("@/lib/requests/enrollment-server"),
  getEnrollByID: jest.fn(),
  getEnrollmentByUserAndDroplet: jest.fn(),
  getEnrollmentsByAuthorizedUser: jest.fn(),
  recordVoyageSteps: jest.fn(),
  calculateDropletAverageRating: jest.fn(async () => 0),
}));
jest.mock("@/lib/requests/voyage-enrollment-server", () => ({
  checkAndCompleteVoyageNode: jest.fn(),
}));
jest.mock("@/lib/requests/droplet", () => ({
  updateDropletAverageRating: jest.fn(),
}));
jest.mock("@/lib/streak-days", () => ({ recordStreakDay: jest.fn() }));
jest.mock("@/lib/reminders", () => ({ clearReminderOnProgress: jest.fn() }));
jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedGetEnrollByID = jest.mocked(getEnrollByID);
const mockedRevalidateTag = jest.mocked(revalidateTag);
const mockedByUserAndDroplet = jest.mocked(getEnrollmentByUserAndDroplet);

const OWNER = 7;
const OTHER = 99;

/** An enrollment owned by user 7, as the ownership check loads it. */
function enrollmentOwnedBySeven() {
  return {
    id: 123,
    documentId: "doc123",
    isComplete: false,
    authorizedUser: { id: OWNER },
    droplet: { id: 1, lessons: [{ id: 1 }, { id: 2 }] },
    viewedLessons: [],
  };
}

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  fetchMock = mockGlobalFetch();
  fetchMock.mockImplementation(async () =>
    makeFetchResponse({ data: { id: 123, viewedLessons: [] } }),
  );
  mockedGetEnrollByID.mockResolvedValue(enrollmentOwnedBySeven() as never);
  jest
    .mocked(getAuthorizedUserByEmail)
    .mockResolvedValue({ id: OWNER, timeZone: "America/New_York" } as never);
});

type Denied = { error?: string; success?: boolean; ok?: boolean };
const expectCode = (result: Denied, code: string) => {
  expect(result.success === false || result.ok === false).toBe(true);
  if ("error" in result && result.error) expect(result.error).toBe(code);
};

// Writes on an existing enrollment: the owner passes, another user is refused.
const ownedWrites: Array<[string, () => Promise<Denied>]> = [
  ["changeEnrollmentRating", () => changeEnrollmentRating(5, "123")],
  [
    "updateViewedLessons",
    () => updateViewedLessons("123", 1, [1, 2]) as Promise<Denied>,
  ],
  ["updateCompletionDate", () => updateCompletionDate("123")],
];

describe.each(ownedWrites)("%s", (name, invoke) => {
  describeServerActionAuth(name, {
    requireRole: mockedRequireRole,
    invoke,
    mutations: () => [fetchMock, mockedRevalidateTag],
    denial: { kind: "owner", nonOwner: authFixtures.as({ id: OTHER }) },
    authorized: {
      as: authFixtures.as({ id: OWNER }),
      expect: (result) => expect(result.success).toBe(true),
    },
    expectDenied: expectCode,
  });
});

describeServerActionAuth("recordMissingCompletion", {
  requireRole: mockedRequireRole,
  invoke: () => recordMissingCompletion("123"),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "owner", nonOwner: authFixtures.as({ id: OTHER }) },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    // Every lesson viewed but no completion date: the backfill case.
    arrange: () => {
      mockedGetEnrollByID.mockResolvedValue({
        ...enrollmentOwnedBySeven(),
        isComplete: true,
      } as never);
    },
    expect: (result) =>
      expect(result).toEqual({ success: true, updated: true }),
  },
  expectDenied: (result) => expect(result.success).toBe(false),
});

describeServerActionAuth("updateEnrollmentFirstTime", {
  requireRole: mockedRequireRole,
  invoke: () =>
    updateEnrollmentFirstTime("123").then(
      () => ({ ok: true }),
      (error: Error) => ({ ok: false, error: error.message }),
    ),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "owner", nonOwner: authFixtures.as({ id: OTHER }) },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    expect: (result) => expect(result.ok).toBe(true),
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ ok: false, error: code }),
});

// Enrolling and unenrolling always act on the session user: there is no
// enrollment or user id to forge, so the gate is the whole check.
describeServerActionAuth("createEnrollment", {
  requireRole: mockedRequireRole,
  invoke: () => createEnrollment({ id: 1 }, []) as Promise<Denied>,
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    arrange: () => {
      mockedByUserAndDroplet.mockResolvedValue(null);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 5 } }));
    },
    expect: (result) => expect(result.ok).toBe(true),
  },
  expectDenied: expectCode,
});

describeServerActionAuth("createEnrollmentFromEmail", {
  requireRole: mockedRequireRole,
  invoke: () =>
    createEnrollmentFromEmail({
      droplet: 1,
      viewedLessons: [],
    }) as Promise<Denied>,
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    arrange: () => {
      mockedByUserAndDroplet.mockResolvedValue(null);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 5 } }));
    },
    // Success returns nothing; a failed write returns an error.
    expect: (result) => {
      expect(result?.error).toBeUndefined();
      expect(mockedRevalidateTag).toHaveBeenCalledWith(
        CACHE_TAGS.enrollments(OWNER),
      );
    },
  },
  expectDenied: expectCode,
});

describeServerActionAuth("deleteEnrollment", {
  requireRole: mockedRequireRole,
  invoke: () =>
    deleteEnrollment({ droplet: 1, viewedLessons: [] }) as Promise<Denied>,
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    arrange: () => {
      mockedByUserAndDroplet.mockResolvedValue(
        enrollmentOwnedBySeven() as never,
      );
      fetchMock.mockResolvedValue(makeEmptyResponse(204));
    },
    // Success returns nothing; a failed write returns an error.
    expect: (result) => {
      expect(result?.error).toBeUndefined();
      expect(mockedRevalidateTag).toHaveBeenCalledWith(
        CACHE_TAGS.enrollments(OWNER),
      );
    },
  },
  expectDenied: expectCode,
});

describeServerActionAuth("togglePlaylistEnrollment", {
  requireRole: mockedRequireRole,
  invoke: () => togglePlaylistEnrollment(3) as Promise<Denied>,
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    arrange: () => {
      jest.mocked(getAuthorizedUserByEmail).mockResolvedValue({
        id: OWNER,
        documentId: "doc7",
        playlists: [],
      } as never);
    },
    expect: (result) => expect(result.success).toBe(true),
  },
  expectDenied: expectCode,
});

describe("one user changing another user's progress", () => {
  it("is refused for every write, and writes nothing", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));

    const results = await Promise.all([
      changeEnrollmentRating(1, "123"),
      updateViewedLessons("123", 1, [1, 2]),
      updateCompletionDate("123"),
      recordMissingCompletion("123"),
      updateEnrollmentFirstTime("123").catch((e: Error) => ({
        error: e.message,
      })),
    ]);

    for (const result of results) {
      expect(result).not.toHaveProperty("success", true);
      expect(result).toEqual(
        expect.objectContaining({
          ...("error" in result ? { error: expect.any(String) } : {}),
        }),
      );
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("is refused even for a System Admin (no bypass)", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));

    const result = await updateCompletionDate("123");

    expect(result).toEqual({ success: false, error: "forbidden" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("createEnrollmentFromEmail input", () => {
  it.each([
    ["an extra key", { droplet: 1, viewedLessons: [], isComplete: true }],
    ["a missing droplet", { viewedLessons: [] }],
    ["a string droplet", { droplet: "1", viewedLessons: [] }],
  ])("rejects %s and writes nothing", async (_name, body) => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OWNER }));

    const result = await createEnrollmentFromEmail(body);

    expect(result).toMatchObject({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("writes only the relations, never the client's other fields", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OWNER }));
    mockedByUserAndDroplet.mockResolvedValue(null);
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 5 } }));

    await createEnrollmentFromEmail({ droplet: 1, viewedLessons: [] });

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(Object.keys(body.data).sort()).toEqual([
      "authorizedUser",
      "droplet",
      "viewedLessons",
    ]);
  });
});

describe("getCompletedDropletsForUser", () => {
  const enrollments = [
    {
      id: 1,
      droplet: { id: 1, lessons: [{ id: 1 }] },
      viewedLessons: [{ id: 1 }],
    },
    {
      id: 2,
      droplet: { id: 2, lessons: [{ id: 1 }, { id: 2 }] },
      viewedLessons: [{ id: 1 }],
    },
    { id: 3, droplet: null, viewedLessons: [] },
    // Same count, but lesson 2 was never viewed
    {
      id: 4,
      droplet: { id: 4, lessons: [{ id: 1 }, { id: 2 }] },
      viewedLessons: [{ id: 1 }, { id: 3 }],
    },
    { id: 5, droplet: { id: 5, lessons: [] }, viewedLessons: [] },
    {
      id: 6,
      isComplete: true,
      droplet: { id: 6, lessons: [{ id: 1 }, { id: 2 }] },
      viewedLessons: [{ id: 1 }],
    },
  ];

  beforeEach(() => {
    jest
      .mocked(getEnrollmentsByAuthorizedUser)
      .mockResolvedValue(enrollments as never);
  });

  it("returns null for a signed-out caller and reads nothing", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());

    expect(await getCompletedDropletsForUser(5)).toBeNull();
    expect(getEnrollmentsByAuthorizedUser).not.toHaveBeenCalled();
  });

  it("refuses a private profile to another user and reads nothing", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));
    jest.mocked(fetchAPI).mockResolvedValue([{ isPublic: false }] as never);

    expect(await getCompletedDropletsForUser(5)).toBeNull();
    expect(getEnrollmentsByAuthorizedUser).not.toHaveBeenCalled();
  });

  it.each([
    [
      "a public profile",
      authFixtures.as({ id: OTHER }),
      5,
      [{ isPublic: true }],
    ],
    [
      "their own private profile",
      authFixtures.as({ id: 5 }),
      5,
      [{ isPublic: false }],
    ],
    ["a System Admin", authFixtures.admin(1), 5, [{ isPublic: false }]],
  ])(
    "returns only finished droplets for %s",
    async (_n, caller, id, target) => {
      mockedRequireRole.mockResolvedValue(caller);
      jest.mocked(fetchAPI).mockResolvedValue(target as never);

      const result = await getCompletedDropletsForUser(id);

      expect(result?.map((d) => d.id)).toEqual([1, 6]);
      expect(getEnrollmentsByAuthorizedUser).toHaveBeenCalledWith(id, {
        populate: expect.any(Object),
      });
    },
  );
});
