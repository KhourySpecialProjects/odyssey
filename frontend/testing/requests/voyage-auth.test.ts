// Auth tests for archiveVoyage (ODY-502 Task 4).
import { archiveVoyage, updateVoyageWithNodes } from "@/lib/requests/voyage";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import { mockGlobalFetch, makeFetchResponse } from "@/lib/testing/mock-helpers";

jest.mock("@/lib/auth/require-role", () => ({
  requireRole: jest.fn(),
}));

jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedRevalidateTag = jest.mocked(revalidateTag);

/** A voyage authored by authorized user 7. */
function voyageAuthoredBySeven() {
  return { id: 1, authors: [{ id: 7 }] };
}

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
});

describeServerActionAuth("archiveVoyage", {
  requireRole: mockedRequireRole,
  invoke: () => archiveVoyage(1, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: {
    kind: "owner",
    nonOwner: authFixtures.as({ id: 99 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue(voyageAuthoredBySeven());
    },
  },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue(voyageAuthoredBySeven());
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    },
    expect: (result) => {
      expect(result.success).toBe(true);
    },
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ success: false, error: code }),
});

describe("archiveVoyage: extra cases", () => {
  it("allows an admin to archive a voyage authored by someone else", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    mockedFetchAPI.mockResolvedValue(voyageAuthoredBySeven());
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));

    const result = await archiveVoyage(1, true);

    expect(result.success).toBe(true);
  });

  it("denies a voyage with no authors and runs no mutation or cache invalidation", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    mockedFetchAPI.mockResolvedValue({ id: 1, authors: [] });

    const result = await archiveVoyage(1, true);

    expect(result).toEqual({ success: false, error: "forbidden" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("returns success:false with no write when the voyage lookup fails", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    mockedFetchAPI.mockRejectedValue(new Error("network error"));

    const result = await archiveVoyage(1, true);

    expect(result.success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });
});

// ─── updateVoyageWithNodes (ODY-505) ─────────────────────────────────────────

const node = {
  localId: "a",
  nodeType: "droplet" as const,
  playlistId: null,
  dropletId: null,
  label: "A",
  isMainPath: true,
  branchType: "required" as const,
  parentLocalId: null,
  orderIndex: 0,
};
const update = (over = {}) =>
  updateVoyageWithNodes({ id: 1, name: "V", nodes: [node], ...over });
const faculty = (id: number) =>
  authFixtures.as({ id, roles: [AuthorizedUserRoleTitle.Faculty] });

/** Ownership lookup returns voyage 1 authored by 7; the node list is empty. */
function arrangeUpdate() {
  mockedFetchAPI.mockImplementation(async (path: string) =>
    path === "/voyages"
      ? [{ id: 1, documentId: "doc1", authors: [{ id: 7 }] }]
      : [],
  );
  fetchMock.mockResolvedValue(
    makeFetchResponse({ data: { id: 1, documentId: "doc1", slug: "v" } }),
  );
}

describeServerActionAuth("updateVoyageWithNodes", {
  requireRole: mockedRequireRole,
  invoke: () => update(),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: {
    kind: "owner",
    nonOwner: faculty(99),
    roles: [AuthorizedUserRoleTitle.SysAdmin, AuthorizedUserRoleTitle.Faculty],
    arrange: arrangeUpdate,
  },
  authorized: {
    as: faculty(7),
    arrange: arrangeUpdate,
    expect: (result) => expect(result.ok).toBe(true),
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ ok: false, error: code, data: null }),
});

describe("updateVoyageWithNodes: extra cases", () => {
  it("lets a System Admin update a voyage they don't own, without an ownership lookup", async () => {
    arrangeUpdate();
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));

    expect((await update()).ok).toBe(true);
    expect(mockedFetchAPI).not.toHaveBeenCalledWith(
      "/voyages",
      expect.anything(),
    );
  });

  it("refuses invalid input before any lookup or write", async () => {
    mockedRequireRole.mockResolvedValue(faculty(7));

    const result = await update({ nodes: [] });

    expect(result).toMatchObject({ ok: false, data: null });
    expect(mockedFetchAPI).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a status other than draft or published", async () => {
    mockedRequireRole.mockResolvedValue(faculty(7));

    expect((await update({ status: "archived" })).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a tree that create would refuse (nested branch) before any lookup", async () => {
    mockedRequireRole.mockResolvedValue(faculty(7));
    const branch = {
      ...node,
      localId: "b",
      isMainPath: false,
      parentLocalId: "a",
    };
    const nested = { ...branch, localId: "c", parentLocalId: "b" };

    const result = await update({ nodes: [node, branch, nested] });

    expect(result.ok).toBe(false);
    expect(mockedFetchAPI).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
