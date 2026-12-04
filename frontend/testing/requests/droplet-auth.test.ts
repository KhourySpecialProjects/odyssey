// Reference example for describeServerActionAuth (ODY-502). Copy this shape for ODY-503–511.
import {
  togglePresentationEnabled,
  setDropletHidden,
  deepDeleteDroplet,
  archiveDroplet,
  createDroplet,
  createNewTag,
  duplicateDroplet,
  favoriteDroplet,
  findDropletByName,
  getAddableDroplets,
  getDraftDroplets,
  getDropletForExport,
  getInReviewDroplets,
} from "@/lib/requests/droplet";
import { getEnrollmentByUserAndDroplet } from "@/lib/requests/enrollment-server";
import { CONTENT_CREATING_ROLES } from "@/lib/auth/content-roles";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import {
  makeDroplet,
  mockGlobalFetch,
  makeFetchResponse,
} from "@/lib/testing/mock-helpers";

// ─── module mocks ────────────────────────────────────────────────────────────

jest.mock("@/lib/auth/require-role", () => ({
  requireRole: jest.fn(),
}));

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
}));

jest.mock("@/lib/requests/enrollment-server", () => ({
  getEnrollmentByUserAndDroplet: jest.fn(),
}));

jest.mock("@/lib/requests/lesson-delete", () => ({
  deleteLessonRecord: jest.fn(),
}));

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
const mockedRevalidateTag = jest.mocked(revalidateTag);

/** A droplet owned by authorized user 7 — the fixture most cases share. */
function dropletOwnedBySeven() {
  return makeDroplet({ id: 1, authorized_users: [{ id: 7 }] });
}

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
});

describeServerActionAuth("togglePresentationEnabled", {
  requireRole: mockedRequireRole,
  invoke: () => togglePresentationEnabled(1, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: {
    kind: "owner",
    nonOwner: authFixtures.as({ id: 99 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    },
  },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    },
    expect: (result) => {
      expect(result.ok).toBe(true);
    },
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ ok: false, error: code, data: null }),
});

describe("togglePresentationEnabled: extra cases", () => {
  it("allows an admin to toggle presentation on a droplet owned by someone else", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));

    const result = await togglePresentationEnabled(1, true);

    expect(result.ok).toBe(true);
  });

  it("denies a droplet with no owners and runs no mutation or cache invalidation", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    mockedFetchAPI.mockResolvedValue([
      makeDroplet({ id: 1, authorized_users: [] }),
    ]);

    const result = await togglePresentationEnabled(1, true);

    expect(result).toEqual({ ok: false, error: "forbidden", data: null });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });
});

describeServerActionAuth("setDropletHidden", {
  requireRole: mockedRequireRole,
  invoke: () => setDropletHidden(1, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: {
    kind: "owner",
    nonOwner: authFixtures.as({ id: 99 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    },
  },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    },
    expect: (result) => {
      expect(result.success).toBe(true);
    },
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ success: false, error: code }),
});

describe("setDropletHidden: extra cases", () => {
  it("allows an admin to hide a droplet owned by someone else", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));

    const result = await setDropletHidden(1, true);

    expect(result.success).toBe(true);
  });

  it("denies a droplet with no owners and runs no mutation or cache invalidation", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    mockedFetchAPI.mockResolvedValue([
      makeDroplet({ id: 1, authorized_users: [] }),
    ]);

    const result = await setDropletHidden(1, true);

    expect(result).toEqual({ success: false, error: "forbidden" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });
});

describeServerActionAuth("deepDeleteDroplet", {
  requireRole: mockedRequireRole,
  invoke: () => deepDeleteDroplet(1),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: {
    kind: "owner",
    nonOwner: authFixtures.as({ id: 99 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    },
  },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([
        { ...dropletOwnedBySeven(), status: "draft" },
      ]);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    },
    expect: (result) => {
      expect(result).toMatchObject({ ok: true });
    },
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ ok: false, error: code, data: null }),
});

describe("deepDeleteDroplet: extra cases", () => {
  it("allows an admin to delete a droplet owned by someone else", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));

    expect(await deepDeleteDroplet(1)).toMatchObject({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses an author for a published droplet", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);

    expect(await deepDeleteDroplet(1)).toEqual({
      ok: false,
      error: "forbidden",
      data: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses an author while the droplet is in review", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    mockedFetchAPI.mockResolvedValue([
      makeDroplet({ id: 1, inReview: true, authorized_users: [{ id: 7 }] }),
    ]);

    expect(await deepDeleteDroplet(1)).toEqual({
      ok: false,
      error: "in_review",
      data: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });
});

// ─── ODY-504: creation, copy, favorite and archive ───────────────────────────

const REVIEWER_ROLES = [Role.SysAdmin, Role.ContentEditor];
const denied = (result: unknown, code: string) =>
  expect(result).toEqual({ ok: false, error: code, data: null });
const deniedFlag = (result: unknown, code: string) =>
  expect(result).toEqual({ success: false, error: code });

describeServerActionAuth("createNewTag", {
  requireRole: mockedRequireRole,
  invoke: () => createNewTag("Graphs"),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: CONTENT_CREATING_ROLES },
  authorized: {
    as: authFixtures.as({ id: 7, roles: [Role.ContentCreator] }),
    arrange: () => {
      fetchMock.mockResolvedValue(
        makeFetchResponse({ data: { id: 3, attributes: { name: "Graphs" } } }),
      );
    },
    expect: (result) => expect(result.success).toBe(true),
  },
  expectDenied: deniedFlag,
});

describeServerActionAuth("createDroplet", {
  requireRole: mockedRequireRole,
  invoke: () =>
    createDroplet({
      name: "New",
      focusArea: "technical",
      type: "knowledge",
      difficulty: "beginner",
      tagIds: [1],
      learningObjectives: ["Learn"],
    } as Parameters<typeof createDroplet>[0]),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: CONTENT_CREATING_ROLES },
  authorized: {
    as: authFixtures.as({ id: 7, roles: [Role.ContentCreator] }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([]);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 3 } }));
    },
    expect: (result) => expect(result.ok).toBe(true),
  },
  expectDenied: denied,
});

describe("createDroplet: the creator is the caller", () => {
  it("connects only the signed-in user as author", async () => {
    mockedRequireRole.mockResolvedValue(
      authFixtures.as({ id: 7, roles: [Role.ContentCreator] }),
    );
    mockedFetchAPI.mockResolvedValue([]);
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 3 } }));

    await createDroplet({
      name: "New",
      focusArea: "technical",
      type: "knowledge",
      difficulty: "beginner",
      tagIds: [1],
      learningObjectives: ["Learn"],
    } as Parameters<typeof createDroplet>[0]);

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.data.authorized_users).toEqual({ connect: ["doc7"] });
  });
});

describeServerActionAuth("archiveDroplet", {
  requireRole: mockedRequireRole,
  invoke: () => archiveDroplet(1, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      jest
        .mocked(getEnrollmentByUserAndDroplet)
        .mockResolvedValue({ id: 5, documentId: "docE5" } as never);
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 5 } }));
    },
    expect: (result) => expect(result.success).toBe(true),
  },
  expectDenied: deniedFlag,
});

describeServerActionAuth("favoriteDroplet", {
  requireRole: mockedRequireRole,
  invoke: () => favoriteDroplet(1, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      fetchMock.mockResolvedValue(
        makeFetchResponse({
          data: { id: 1, attributes: { usersFavorited: { data: [] } } },
        }),
      );
    },
    expect: (result) => expect(result.success).toBe(true),
  },
  expectDenied: deniedFlag,
});

describeServerActionAuth("duplicateDroplet", {
  requireRole: mockedRequireRole,
  invoke: () => duplicateDroplet(1),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: {
    kind: "owner",
    nonOwner: authFixtures.as({ id: 99 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    },
  },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
      fetchMock.mockImplementation(async (_url, init) =>
        makeFetchResponse(
          init?.method === "POST"
            ? { data: { id: 50, documentId: "docNew", attributes: {} } }
            : { data: [] },
        ),
      );
    },
    expect: (result) => expect(result.ok).toBe(true),
  },
  expectDenied: denied,
});

describe("duplicateDroplet: who may copy", () => {
  beforeEach(() => {
    mockedFetchAPI.mockResolvedValue([dropletOwnedBySeven()]);
    fetchMock.mockImplementation(async (_url, init) =>
      makeFetchResponse(
        init?.method === "POST"
          ? { data: { id: 50, documentId: "docNew", attributes: {} } }
          : { data: [] },
      ),
    );
  });

  it.each([
    ["Content Editor", Role.ContentEditor, true],
    ["System Admin", Role.SysAdmin, true],
    ["non-author Faculty", Role.Faculty, false],
    ["non-author Content Creator", Role.ContentCreator, false],
  ])("%s who isn't an author: allowed is %s", async (_n, role, allowed) => {
    mockedRequireRole.mockResolvedValue(
      authFixtures.as({ id: 99, roles: [role] }),
    );

    const result = await duplicateDroplet(1);

    expect(result.ok).toBe(allowed);
    if (!allowed) {
      expect(result.error).toBe("forbidden");
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("refuses a droplet that doesn't exist", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    mockedFetchAPI.mockResolvedValue([]);

    expect(await duplicateDroplet(1)).toEqual({
      ok: false,
      error: "Not Found",
      data: null,
    });
  });
});

// ─── ODY-504: reads ──────────────────────────────────────────────────────────

describeServerActionAuth("getDraftDroplets", {
  requireRole: mockedRequireRole,
  invoke: () => getDraftDroplets(),
  mutations: () => [mockedFetchAPI],
  denial: { kind: "role", roles: REVIEWER_ROLES },
  authorized: {
    as: authFixtures.admin(1),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([makeDroplet({ id: 1 })]);
    },
    expect: (result) => expect(result).toHaveLength(1),
  },
  expectDenied: (result) => expect(result).toEqual([]),
});

describeServerActionAuth("getInReviewDroplets", {
  requireRole: mockedRequireRole,
  invoke: () => getInReviewDroplets(),
  mutations: () => [mockedFetchAPI],
  denial: { kind: "role", roles: REVIEWER_ROLES },
  authorized: {
    as: authFixtures.as({ id: 3, roles: [Role.ContentEditor] }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([makeDroplet({ id: 1 })]);
    },
    expect: (result) => expect(result).toHaveLength(1),
  },
  expectDenied: (result) => expect(result).toEqual([]),
});

describeServerActionAuth("getAddableDroplets", {
  requireRole: mockedRequireRole,
  invoke: () => getAddableDroplets(),
  mutations: () => [mockedFetchAPI],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([makeDroplet({ id: 1 })]);
    },
    expect: (result) => expect(result).toHaveLength(1),
  },
  expectDenied: (result) => expect(result).toEqual([]),
});

describeServerActionAuth("findDropletByName", {
  requireRole: mockedRequireRole,
  invoke: () => findDropletByName("Taken"),
  mutations: () => [mockedFetchAPI],
  denial: { kind: "role", roles: CONTENT_CREATING_ROLES },
  authorized: {
    as: authFixtures.as({ id: 7, roles: [Role.ContentCreator] }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([
        makeDroplet({ id: 1, slug: "taken", status: "published" }),
      ]);
    },
    expect: (result) =>
      expect(result).toEqual({
        isDraft: false,
        slug: "taken",
        authorName: null,
      }),
  },
  expectDenied: (result) => expect(result).toBeNull(),
});

describeServerActionAuth("getDropletForExport", {
  requireRole: mockedRequireRole,
  invoke: () => getDropletForExport("a-droplet"),
  mutations: () => [mockedFetchAPI],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([
        makeDroplet({ id: 1, status: "published", authorized_users: [] }),
      ]);
    },
    expect: (result) => expect(result).toMatchObject({ id: 1 }),
  },
  expectDenied: (result) => expect(result).toBeNull(),
});

describe("getDropletForExport: drafts", () => {
  const draft = () =>
    makeDroplet({ id: 1, status: "draft", authorized_users: [{ id: 7 }] });

  it.each([
    ["a non-author", authFixtures.as({ id: 99 }), null],
    ["an author", authFixtures.as({ id: 7 }), { id: 1 }],
    [
      "a Content Editor",
      authFixtures.as({ id: 99, roles: [Role.ContentEditor] }),
      { id: 1 },
    ],
  ])("%s gets %j", async (_who, gate, expected) => {
    mockedRequireRole.mockResolvedValue(gate);
    mockedFetchAPI.mockResolvedValue([draft()]);

    const result = await getDropletForExport("a-draft");

    if (expected) expect(result).toMatchObject(expected);
    else expect(result).toBeNull();
  });
});
