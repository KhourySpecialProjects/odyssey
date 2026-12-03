const {
  getManagedGroups,
  getGroupBySlug,
  getGroupByID,
  getUserGroups,
  refreshUserGroups,
  updateGroupMembers,
  addGroupMembers,
  removeGroupMembers,
  changeGroupMemberRole,
  deleteGroup,
} = require("../../lib/requests/groups");

const {
  createGroup,
  getGroupBySlugV2,
  updateGroup,
  enrollUsers,
  assignDropletDueDate,
  assignPlaylistDueDate,
  getGroupDueDate,
  getGroupDueDates,
  getUserDueDates,
  archiveGroup,
  setGroupArchivedForMe,
} = require("../../lib/requests/groups");

const { fetchAPI } = require("../../lib/utils");
const {
  getAuthorizedUserByEmail,
  getAuthorizedUsersByEmails,
  createAuthorizedUser,
} = require("../../lib/requests/authorized-user");
const { createEnrollmentDirect } = require("../../lib/requests/enrollment");
const { enrollInPlaylist } = require("../../lib/requests/playlist-enrollment");
const { revalidateTag } = require("next/cache");
const { makeEmptyResponse } = require("../../lib/testing/mock-helpers");
const { CACHE_TAGS } = require("../../lib/cache-tags");
const {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
} = require("../../lib/strapi-document-id");

// Re-installs the global documentId mock after jest.resetAllMocks() wipes it.
const { installDocumentIdMock } = require("../../lib/testing/document-id-mock");
// Non-identity mapping (5 -> "doc5") to prove documentIds reach the request body.
const useDocPrefixedIds = () => {
  const toDoc = (ref) =>
    ref && typeof ref === "object" && ref.documentId
      ? ref.documentId
      : "doc" + (typeof ref === "object" ? ref.id : ref);
  resolveDocumentId.mockImplementation(async (_c, ref) => toDoc(ref));
  resolveDocumentIds.mockImplementation(async (_c, refs) => refs.map(toDoc));
  strapiEntryUrl.mockImplementation(
    async (collection, ref) =>
      `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/${collection}/${toDoc(ref)}`,
  );
};

jest.mock("../../lib/utils", () => ({
  fetchAPI: jest.fn(),
  flattenAttributes: jest.fn((data) => {
    if (Array.isArray(data)) {
      return data.map((item) => ({
        id: item.id,
        ...item.attributes,
      }));
    }
    return data;
  }),
}));

jest.mock("../../lib/utils", () => ({
  fetchAPI: jest.fn(),
}));

jest.mock("../../lib/requests/authorized-user", () => ({
  getAuthorizedUserByEmail: jest.fn(),
  getAuthorizedUsersByEmails: jest.fn(),
  createAuthorizedUser: jest.fn(),
}));

jest.mock("../../lib/requests/enrollment", () => ({
  createEnrollmentFromEmail: jest.fn(),
  createEnrollmentDirect: jest.fn(),
}));

jest.mock("../../lib/requests/playlist-enrollment", () => ({
  enrollInPlaylist: jest.fn(),
}));

jest.mock("../../lib/requests/authorized-user-roles", () => ({
  getAuthorizedUserRoleIdByTitle: jest.fn().mockResolvedValue(1),
}));

const { getCurrentUser } = require("@/lib/auth/session");
jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

const { requireRole } = require("@/lib/auth/require-role");
jest.mock("@/lib/auth/require-role", () => ({
  requireRole: jest.fn(),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
}));

global.fetch = jest.fn();

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

beforeEach(() => {
  jest.clearAllMocks();
  installDocumentIdMock();
  process.env.NEXT_PUBLIC_STRAPI_API_URL = "http://test-api-url";
  process.env.STRAPI_ACCESS_TOKEN = "test-token";
});

describe("Groups Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEXT_PUBLIC_STRAPI_API_URL = "http://test-api-url";
    process.env.STRAPI_ACCESS_TOKEN = "test-token";
  });

  describe("refreshUserGroups", () => {
    it("invalidates the caller's per-user tag when authenticated", async () => {
      requireRole.mockResolvedValueOnce({
        ok: true,
        user: { id: 7, email: "a@b.c", roles: [] },
      });

      const result = await refreshUserGroups();

      expect(result).toEqual({ ok: true });
      expect(revalidateTag).toHaveBeenCalledTimes(1);
      expect(revalidateTag).toHaveBeenCalledWith("user-groups-7");
      expect(revalidateTag).not.toHaveBeenCalledWith("groups");
    });

    it("returns the auth error and invalidates nothing when unauthenticated", async () => {
      requireRole.mockResolvedValueOnce({
        ok: false,
        error: "unauthenticated",
      });

      const result = await refreshUserGroups();

      expect(result).toEqual({ ok: false, error: "unauthenticated" });
      expect(revalidateTag).not.toHaveBeenCalled();
    });

    it("calls requireRole with an empty allowed-roles array", async () => {
      requireRole.mockResolvedValueOnce({
        ok: true,
        user: { id: 7, email: "a@b.c", roles: [] },
      });

      await refreshUserGroups();

      expect(requireRole).toHaveBeenCalledWith([]);
    });
  });
});

describe("documentId handling (ODY-601)", () => {
  beforeEach(() => {
    useDocPrefixedIds();
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "a@b.c", roles: ["System Admin"] },
    });
  });

  // The first Strapi call of a group action loads the group (authorizeGroup).
  const loadGroup = (group) => fetchAPI.mockResolvedValueOnce([group]);

  it("updateGroupMembers puts to the group documentId and sends user documentIds", async () => {
    loadGroup({ id: 1, documentId: "doc1" });
    fetchAPI.mockResolvedValueOnce({ id: 1 });

    await updateGroupMembers(1, {
      disconnect: { role: "members", userIds: [5] },
      connect: { role: "admins", userIds: [6, 7] },
    });

    expect(resolveDocumentIds).toHaveBeenCalledWith("authorized-users", [6, 7]);
    expect(fetchAPI).toHaveBeenLastCalledWith("/groups/doc1", {
      options: {
        method: "PUT",
        body: JSON.stringify({
          data: {
            admins: { connect: ["doc6", "doc7"] },
            members: { disconnect: ["doc5"] },
          },
        }),
      },
    });
  });

  it("createGroup sends documentIds for creator and every relation", async () => {
    fetchAPI.mockResolvedValueOnce({ id: 9 });

    await createGroup({
      groupName: "G",
      initialMembers: { admins: [1], managers: [2], memberIds: [3] },
      droplets: [4],
      playlists: [5],
      voyages: [6],
    });

    const body = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
    expect(body.data.creator).toBe("doc5");
    expect(body.data.admins).toEqual({ set: ["doc1"] });
    expect(body.data.managers).toEqual({ set: ["doc2"] });
    expect(body.data.members).toEqual({ set: ["doc3"] });
    expect(body.data.droplets).toEqual({ connect: ["doc4"] });
    expect(body.data.playlists).toEqual({ connect: ["doc5"] });
    expect(body.data.voyages).toEqual({ connect: ["doc6"] });
  });

  it("updateGroup resolves relations from numeric ids and ignores client documentIds", async () => {
    loadGroup({ id: 1, documentId: "doc1" });
    fetchAPI.mockResolvedValueOnce({ id: 1 });

    await updateGroup(1, {
      memberIds: [20],
      droplets: [{ id: 1, documentId: "forgedDroplet" }, { id: 2 }],
      playlists: [{ id: 4, documentId: "forgedPlaylist" }],
      voyages: [{ id: 3, documentId: "forgedVoyage" }],
    });

    expect(fetchAPI.mock.calls[1][0]).toBe("/groups/doc1");
    const body = JSON.parse(fetchAPI.mock.calls[1][1].options.body);
    expect(body.data.members.set).toEqual(["doc20"]);
    expect(body.data.droplets.set).toEqual(["doc1", "doc2"]);
    expect(body.data.playlists.set).toEqual(["doc4"]);
    expect(body.data.voyages.set).toEqual(["doc3"]);
  });

  it("assignDropletDueDate resolves the create body from numeric ids and ignores client documentIds", async () => {
    loadGroup({ id: 1, documentId: "doc1", members: [{ id: 10 }] });
    fetchAPI.mockResolvedValueOnce([]);
    global.fetch.mockResolvedValueOnce({ ok: true });

    const result = await assignDropletDueDate("2023-12-31", 1, 101);

    expect(result).toEqual({ success: true });
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.data).toEqual({
      dueDate: "2023-12-31",
      authorized_user: "doc10",
      droplet: "doc101",
      group: "doc1",
    });
  });

  it("assignPlaylistDueDate resolves bare numeric ids to documentIds in the create body", async () => {
    loadGroup({ id: 1, documentId: "doc1", members: [{ id: 10 }] });
    fetchAPI.mockResolvedValueOnce([]);
    global.fetch.mockResolvedValueOnce({ ok: true });

    await assignPlaylistDueDate(null, 1, 201);

    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.data).toEqual({
      dueDate: null,
      authorized_user: "doc10",
      playlist: "doc201",
      group: "doc1",
    });
  });

  it("assignDropletDueDate updates an existing due date by its documentId without a lookup", async () => {
    loadGroup({ id: 1, documentId: "doc1", members: [{ id: 10 }] });
    fetchAPI.mockResolvedValueOnce([
      { id: 201, documentId: "ddDoc", authorized_user: { id: 10 } },
    ]);
    global.fetch.mockResolvedValueOnce({ ok: true });

    await assignDropletDueDate("2023-12-31", 1, 101);

    expect(global.fetch.mock.calls[0][0]).toBe(
      "http://test-api-url/api/due-dates/ddDoc",
    );
    expect(resolveDocumentId).not.toHaveBeenCalledWith(
      "due-dates",
      expect.anything(),
    );
  });

  it("assignDropletDueDate treats a missing relation target like a failed create", async () => {
    const {
      StrapiEntryNotFoundError,
    } = require("../../lib/strapi-document-id");
    loadGroup({ id: 1, documentId: "doc1", members: [{ id: 10 }] });
    fetchAPI.mockResolvedValueOnce([]);
    resolveDocumentId.mockRejectedValue(new StrapiEntryNotFoundError("gone"));

    const result = await assignDropletDueDate("2023-12-31", 1, 101);

    expect(result).toEqual({
      success: false,
      error: "Failed to process due dates for some users",
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("deleteGroup deletes the loaded group's documentId and reads an empty 204", async () => {
    loadGroup({ id: 123, documentId: "groupDoc" });
    global.fetch.mockResolvedValueOnce(makeEmptyResponse(204));

    const result = await deleteGroup(123);

    expect(result).toEqual({ ok: true, error: null, data: null });
    expect(global.fetch.mock.calls[0][0]).toBe(
      "http://test-api-url/api/groups/groupDoc",
    );
  });
});

describe("setGroupArchivedForMe", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockParticipantFetch = () =>
    fetchAPI.mockResolvedValueOnce({
      id: 10,
      creator: { id: 1 },
      admins: [{ id: 2 }],
      managers: [{ id: 3 }],
      members: [{ id: 5 }],
    });

  it("returns unauthenticated and makes no request when the caller is unauthenticated", async () => {
    requireRole.mockResolvedValueOnce({
      ok: false,
      error: "unauthenticated",
    });

    const result = await setGroupArchivedForMe(10, true);

    expect(result).toEqual({ success: false, error: "unauthenticated" });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns forbidden and makes no PUT when the caller has no role in the group", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 99, email: "outsider@example.com", roles: [] },
    });
    mockParticipantFetch();

    const result = await setGroupArchivedForMe(10, true);

    expect(result).toEqual({ success: false, error: "forbidden" });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("archives the group for a plain member and revalidates", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });
    mockParticipantFetch();
    global.fetch.mockResolvedValueOnce({ ok: true });

    const result = await setGroupArchivedForMe(10, true);

    expect(result).toEqual({ success: true });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/groups/doc10"),
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          data: { users_archived: { connect: ["doc5"] } },
        }),
      }),
    );
    expect(revalidateTag).toHaveBeenCalledWith("groups");
  });

  it("unarchives (disconnects) the caller when archived is false", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });
    mockParticipantFetch();
    global.fetch.mockResolvedValueOnce({ ok: true });

    const result = await setGroupArchivedForMe(10, false);

    expect(result).toEqual({ success: true });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/groups/doc10"),
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          data: { users_archived: { disconnect: ["doc5"] } },
        }),
      }),
    );
    expect(revalidateTag).toHaveBeenCalledWith("groups");
  });

  it("uses the session user id from requireRole, never a client-supplied id", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 2, email: "admin@example.com", roles: [] },
    });
    mockParticipantFetch();
    global.fetch.mockResolvedValueOnce({ ok: true });

    await setGroupArchivedForMe(10, true);

    const [, fetchOptions] = global.fetch.mock.calls[0];
    const body = JSON.parse(fetchOptions.body);
    expect(body.data.users_archived.connect).toEqual(["doc2"]);
  });

  it("returns a failure and does not revalidate when Strapi rejects the PUT", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });
    mockParticipantFetch();
    global.fetch.mockResolvedValueOnce({ ok: false, status: 400 });

    const result = await setGroupArchivedForMe(10, true);

    expect(result).toEqual({
      success: false,
      error: "Failed to update archive state",
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns a failure and does not revalidate when fetchAPI throws (e.g. Strapi 4xx/5xx)", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });
    fetchAPI.mockRejectedValueOnce(new Error("Strapi request failed"));

    const result = await setGroupArchivedForMe(10, true);

    expect(result).toEqual({
      success: false,
      error: "Failed to update archive state",
    });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns a failure and does not revalidate when the PUT fetch rejects (network error)", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });
    mockParticipantFetch();
    global.fetch.mockRejectedValueOnce(new Error("Network error"));

    const result = await setGroupArchivedForMe(10, true);

    expect(result).toEqual({
      success: false,
      error: "Failed to update archive state",
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns invalid input and makes no request for a non-integer groupId", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });

    const result = await setGroupArchivedForMe(1.5, true);

    expect(result).toEqual({ success: false, error: "invalid input" });
    expect(fetchAPI).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns invalid input and makes no request for a non-positive groupId", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });

    const result = await setGroupArchivedForMe(-1, true);

    expect(result).toEqual({ success: false, error: "invalid input" });
    expect(fetchAPI).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns invalid input and makes no request when archived is not a boolean", async () => {
    requireRole.mockResolvedValueOnce({
      ok: true,
      user: { id: 5, email: "member@example.com", roles: [] },
    });

    const result = await setGroupArchivedForMe(10, "true");

    expect(result).toEqual({ success: false, error: "invalid input" });
    expect(fetchAPI).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
