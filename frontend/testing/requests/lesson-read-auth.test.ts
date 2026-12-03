// Auth tests for the ODY-504 lesson, dataset and lesson-lock actions.
import {
  completeLesson,
  getLessonBySlug,
  markLessonAsComplete,
  revalidateLesson,
} from "@/lib/requests/lesson";
import { getDatasetsByDropletId } from "@/lib/requests/dataset";
import { getCurrentAuthorizedUserId } from "@/lib/requests/lesson-lock";
import { requireRole } from "@/lib/auth/require-role";
import { checkDropletRead, checkLessonRead } from "@/lib/auth/droplet-read";
import { CONTENT_CREATING_ROLES } from "@/lib/auth/content-roles";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { resolveDocumentIds, strapiEntryUrl } from "@/lib/strapi-document-id";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import { mockGlobalFetch, makeFetchResponse } from "@/lib/testing/mock-helpers";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/auth/droplet-read", () => ({
  checkLessonRead: jest.fn(),
  checkDropletRead: jest.fn(),
}));
jest.mock("@/lib/auth/review-freeze", () => ({
  checkLessonWrite: jest.fn().mockResolvedValue({ ok: true }),
  checkDropletContentWrite: jest.fn().mockResolvedValue({ ok: true }),
  checkDatasetWrite: jest.fn().mockResolvedValue({ ok: true }),
  getLessonReviewState: jest.fn(),
}));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/lib/strapi-document-id", () => ({
  ...jest.requireActual("@/lib/strapi-document-id"),
  strapiEntryUrl: jest.fn(),
  resolveDocumentIds: jest.fn(),
  resolveDocumentId: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedRevalidateTag = jest.mocked(revalidateTag);
const mockedCheckLessonRead = jest.mocked(checkLessonRead);
const mockedCheckDropletRead = jest.mocked(checkDropletRead);

const caller = () => authFixtures.as({ id: 7 });

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("lesson-read-auth", () => {
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockGlobalFetch();
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    jest
      .mocked(strapiEntryUrl)
      .mockResolvedValue("http://strapi/api/enrollments/docE");
    jest
      .mocked(resolveDocumentIds)
      .mockImplementation(async (_c, refs) => refs.map((r) => `doc${r}`));
  });

  describeServerActionAuth("markLessonAsComplete", {
    requireRole: mockedRequireRole,
    invoke: () => markLessonAsComplete("9", [1], 2),
    mutations: () => [fetchMock, mockedRevalidateTag],
    // The enrollment lookup finds nothing for this caller: not their enrollment.
    denial: {
      kind: "owner",
      nonOwner: caller(),
      arrange: () => {
        fetchMock = mockGlobalFetch();
        mockedFetchAPI.mockResolvedValue([]);
      },
    },
    authorized: {
      as: caller(),
      arrange: () => {
        fetchMock = mockGlobalFetch();
        fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 9 } }));
        mockedFetchAPI.mockResolvedValue([{ id: 9 }]);
      },
      expect: (result) => expect(result).toBe(true),
    },
    expectDenied: (result) => expect(result).toBe(false),
  });

  it("markLessonAsComplete asks for the caller's own enrollment only", async () => {
    mockedRequireRole.mockResolvedValue(caller());
    mockedFetchAPI.mockResolvedValue([{ id: 9 }]);
    await markLessonAsComplete("9", [1], 2);
    const params = mockedFetchAPI.mock.calls[0][1]?.urlParams as {
      filters: { $and: unknown[] };
    };
    expect(params.filters.$and).toContainEqual({
      authorizedUser: { id: { $eq: 7 } },
    });
  });

  describeServerActionAuth("completeLesson", {
    requireRole: mockedRequireRole,
    invoke: () => completeLesson(5, [1, 2]),
    mutations: () => [fetchMock, mockedRevalidateTag],
    denial: {
      kind: "owner",
      nonOwner: caller(),
      arrange: () => {
        fetchMock = mockGlobalFetch();
        mockedFetchAPI.mockResolvedValue([]);
      },
    },
    authorized: {
      as: caller(),
      arrange: () => {
        fetchMock = mockGlobalFetch();
        fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 5 } }));
        mockedFetchAPI.mockResolvedValue([{ id: 5 }]);
      },
      expect: (result) => expect(result).toEqual({ success: true }),
    },
    expectDenied: (result, code) =>
      expect(result).toEqual({ success: false, error: code }),
  });

  describeServerActionAuth("revalidateLesson", {
    requireRole: mockedRequireRole,
    invoke: () => revalidateLesson(),
    mutations: () => [mockedRevalidateTag],
    denial: { kind: "role", roles: CONTENT_CREATING_ROLES },
    authorized: {
      as: authFixtures.as({ id: 7 }),
      expect: () => undefined,
    },
    expectDenied: (result) => expect(result).toBeUndefined(),
  });

  describe("getLessonBySlug", () => {
    it("returns nothing and reads nothing when signed out", async () => {
      mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
      mockedFetchAPI.mockClear();
      expect(await getLessonBySlug("a-lesson")).toBeUndefined();
      expect(mockedFetchAPI).not.toHaveBeenCalled();
    });

    it("hides a draft lesson from someone who can't read its droplets", async () => {
      mockedRequireRole.mockResolvedValue(caller());
      mockedFetchAPI.mockResolvedValue([{ id: 3, slug: "a-lesson" }]);
      mockedCheckLessonRead.mockResolvedValue({
        ok: false,
        error: "forbidden",
      });
      expect(await getLessonBySlug("a-lesson")).toBeUndefined();
      expect(mockedCheckLessonRead).toHaveBeenCalledWith(
        expect.objectContaining({ id: 7 }),
        3,
      );
    });

    it("returns a lesson the caller may read", async () => {
      mockedRequireRole.mockResolvedValue(caller());
      mockedFetchAPI.mockResolvedValue([{ id: 3, slug: "a-lesson" }]);
      mockedCheckLessonRead.mockResolvedValue({ ok: true });
      expect(await getLessonBySlug("a-lesson")).toEqual({
        id: 3,
        slug: "a-lesson",
      });
    });
  });

  describe("getDatasetsByDropletId", () => {
    it("returns [] and reads nothing when signed out", async () => {
      mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
      mockedFetchAPI.mockClear();
      expect(await getDatasetsByDropletId(1)).toEqual([]);
      expect(mockedFetchAPI).not.toHaveBeenCalled();
    });

    it("returns [] for a droplet the caller can't read", async () => {
      mockedRequireRole.mockResolvedValue(caller());
      mockedCheckDropletRead.mockResolvedValue({
        ok: false,
        error: "forbidden",
      });
      mockedFetchAPI.mockClear();
      expect(await getDatasetsByDropletId(1)).toEqual([]);
      expect(mockedFetchAPI).not.toHaveBeenCalled();
    });

    it("returns the datasets of a droplet the caller can read", async () => {
      mockedRequireRole.mockResolvedValue(caller());
      mockedCheckDropletRead.mockResolvedValue({ ok: true });
      mockedFetchAPI.mockResolvedValue([{ id: 1 }]);
      expect(await getDatasetsByDropletId(1)).toEqual([{ id: 1 }]);
    });
  });

  describe("getCurrentAuthorizedUserId", () => {
    it("is null when signed out", async () => {
      mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
      expect(await getCurrentAuthorizedUserId()).toBeNull();
    });

    it("is the session user's id", async () => {
      mockedRequireRole.mockResolvedValue(caller());
      expect(await getCurrentAuthorizedUserId()).toBe(7);
    });
  });
});
