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
} = require("../../lib/requests/authorized-user-server");
const {
  createEnrollmentDirect,
} = require("../../lib/requests/enrollment-server");
const {
  enrollInPlaylist,
} = require("../../lib/requests/playlist-enrollment-server");
const { revalidateTag } = require("next/cache");
const {
  makeEmptyResponse,
  makeFetchResponse,
} = require("../../lib/testing/mock-helpers");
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

jest.mock("../../lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
  getAuthorizedUsersByEmails: jest.fn(),
  createAuthorizedUser: jest.fn(),
}));

jest.mock("../../lib/requests/enrollment-server", () => ({
  createEnrollmentDirect: jest.fn(),
}));

jest.mock("../../lib/requests/playlist-enrollment-server", () => ({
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

// ─── Behaviour restored under the ODY-503 auth checks ───────────────────────
// Who may call each action is in groups-auth.test.ts. Here the caller is a
// System Admin (or Faculty for createGroup), so every call reaches its Strapi
// work. Dropped on purpose: the old `userId`, `{ populate, sort, pagination }`
// and group-object arguments, which the actions no longer take (the caller
// comes from the session and groups are loaded from `groupId`), the "explicit
// page" getUserGroups case, and the "group no longer exists" delete case (a
// missing group is now `forbidden`, tested in groups-auth.test.ts).

describe("group requests under auth (ODY-503)", () => {
  const GROUP = {
    id: 1,
    documentId: "doc1",
    creator: { id: 7 },
    members: [{ id: 10 }, { id: 11 }],
  };

  const signIn = (user = {}) =>
    requireRole.mockResolvedValue({
      ok: true,
      user: {
        id: 5,
        email: "a@b.c",
        documentId: "doc5",
        roles: ["System Admin"],
        ...user,
      },
    });

  /** Strapi, by path: `/groups` is the stored group, `routes` answers the rest. */
  const serve = (group = {}, routes = {}) =>
    fetchAPI.mockImplementation(async (path, opts) => {
      if (path === "/groups") return [{ ...GROUP, ...group }];
      const route = routes[path];
      if (route instanceof Error) throw route;
      return typeof route === "function" ? route(opts) : route ?? [];
    });

  const sentBody = (path) =>
    JSON.parse(fetchAPI.mock.calls.find(([p]) => p === path)[1].options.body)
      .data;
  const fetchedBody = (call) =>
    JSON.parse(global.fetch.mock.calls[call][1].body);

  beforeEach(() => {
    fetchAPI.mockReset();
    global.fetch.mockReset();
    requireRole.mockReset();
    installDocumentIdMock();
    signIn();
    serve();
    global.fetch.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
  });

  describe("reads of one group", () => {
    const reads = [
      ["getGroupBySlug", () => getGroupBySlug("g"), { slug: { $eq: "g" } }],
      ["getGroupBySlugV2", () => getGroupBySlugV2("g"), { slug: { $eq: "g" } }],
      ["getGroupByID", () => getGroupByID(1), { id: { $eq: 1 } }],
    ];

    it.each(reads)(
      "%s sends one tagged, cached query",
      async (_n, read, filters) => {
        expect(await read()).toMatchObject({ id: 1 });
        expect(fetchAPI).toHaveBeenCalledWith("/groups", {
          urlParams: expect.objectContaining({ filters }),
          next: { tags: ["groups"], revalidate: 900 },
        });
      },
    );

    it.each(reads)(
      "%s returns null when no group matches",
      async (_n, read) => {
        fetchAPI.mockResolvedValue([]);
        expect(await read()).toBeNull();
      },
    );

    it.each(reads)("%s rethrows a Strapi error", async (_n, read) => {
      fetchAPI.mockRejectedValue(new Error("down"));
      await expect(read()).rejects.toThrow("down");
    });

    it("getGroupBySlugV2 populates people, droplets, playlists and voyages", async () => {
      await getGroupBySlugV2("g");
      const { populate } = fetchAPI.mock.calls[0][1].urlParams;
      expect(Object.keys(populate)).toEqual([
        "members",
        "admins",
        "managers",
        "creator",
        "droplets",
        "playlists",
        "voyages",
      ]);
    });
  });

  describe("the signed-in user's group lists", () => {
    const lists = [
      ["getManagedGroups", getManagedGroups, 25, ["groups"], 3],
      ["getUserGroups", getUserGroups, 100, ["groups", "user-groups-5"], 4],
    ];

    it.each(lists)(
      "%s queries by the session user",
      async (_n, read, pageSize, tags, roles) => {
        fetchAPI.mockResolvedValue([{ id: 1 }]);
        expect(await read()).toEqual([{ id: 1 }]);
        const [path, config] = fetchAPI.mock.calls[0];
        expect(path).toBe("/groups");
        expect(config.urlParams).toMatchObject({
          sort: ["groupName:asc"],
          fields: ["id", "groupName", "slug", "semester", "isArchived"],
          pagination: { pageSize, page: 1 },
        });
        const ids = config.urlParams.filters.$or.map(
          (f) => Object.values(f)[0].id.$eq,
        );
        expect(ids).toEqual(Array(roles).fill(5));
        expect(config.next).toEqual({ tags, revalidate: 900 });
      },
    );

    it.each(lists)("%s rethrows a Strapi error", async (_n, read) => {
      fetchAPI.mockRejectedValue(new Error("down"));
      await expect(read()).rejects.toThrow("down");
    });

    it("getUserGroups reads every page and tags each with the per-user tag", async () => {
      const page = Array.from({ length: 100 }, (_, i) => ({ id: i + 1 }));
      fetchAPI.mockResolvedValueOnce(page).mockResolvedValueOnce([{ id: 101 }]);
      expect(await getUserGroups()).toHaveLength(101);
      expect(fetchAPI.mock.calls.map(([, c]) => c.next.tags)).toEqual([
        ["groups", "user-groups-5"],
        ["groups", "user-groups-5"],
      ]);
    });
  });

  describe("membership changes", () => {
    const changes = [
      [
        "updateGroupMembers connects",
        () =>
          updateGroupMembers(1, {
            connect: { role: "members", userIds: [10, 11] },
          }),
        { members: { connect: ["doc10", "doc11"] } },
      ],
      [
        "updateGroupMembers disconnects",
        () =>
          updateGroupMembers(1, {
            disconnect: { role: "managers", userIds: [15] },
          }),
        { managers: { disconnect: ["doc15"] } },
      ],
      [
        "updateGroupMembers connects and disconnects",
        () =>
          updateGroupMembers(1, {
            connect: { role: "admins", userIds: [20] },
            disconnect: { role: "members", userIds: [5] },
          }),
        { admins: { connect: ["doc20"] }, members: { disconnect: ["doc5"] } },
      ],
      [
        "addGroupMembers defaults to members",
        () => addGroupMembers(1, [10, 11]),
        { members: { connect: ["doc10", "doc11"] } },
      ],
      [
        "addGroupMembers with a role",
        () => addGroupMembers(1, [12], "admins"),
        { admins: { connect: ["doc12"] } },
      ],
      [
        "removeGroupMembers defaults to members",
        () => removeGroupMembers(1, [10]),
        { members: { disconnect: ["doc10"] } },
      ],
      [
        "removeGroupMembers with a role",
        () => removeGroupMembers(1, [15], "managers"),
        { managers: { disconnect: ["doc15"] } },
      ],
      [
        "changeGroupMemberRole members to managers",
        () => changeGroupMemberRole(1, 5, "members", "managers"),
        { members: { disconnect: ["doc5"] }, managers: { connect: ["doc5"] } },
      ],
      [
        "changeGroupMemberRole admins to members",
        () => changeGroupMemberRole(1, 5, "admins", "members"),
        { admins: { disconnect: ["doc5"] }, members: { connect: ["doc5"] } },
      ],
    ];

    it.each(changes)(
      "%s: one PUT to the group, then revalidates",
      async (_n, change, expected) => {
        serve({}, { "/groups/doc1": { id: 1, groupName: "G" } });
        expect(await change()).toEqual({
          ok: true,
          error: null,
          data: { id: 1, groupName: "G" },
        });
        expect(sentBody("/groups/doc1")).toEqual(expected);
        expect(revalidateTag).toHaveBeenCalledWith("groups");
      },
    );

    it.each(changes)(
      "%s: a Strapi error rejects without revalidating",
      async (_n, change) => {
        serve({}, { "/groups/doc1": new Error("boom") });
        await expect(change()).rejects.toThrow("boom");
        expect(revalidateTag).not.toHaveBeenCalled();
      },
    );
  });

  describe("createGroup", () => {
    beforeEach(() => signIn({ roles: ["Faculty"] }));

    it("sends every field and relation, with the caller as creator", async () => {
      fetchAPI.mockResolvedValue({ id: 123 });
      const result = await createGroup({
        groupName: "Test Group",
        description: "About it",
        semester: "Fall 2023",
        initialMembers: {
          admins: [10, 11],
          managers: [12],
          memberIds: [20, 21],
        },
        droplets: [1, 2],
        playlists: [3, 4],
      });
      expect(result).toEqual({ ok: true, error: null, data: { id: 123 } });
      expect(sentBody("/groups")).toMatchObject({
        groupName: "Test Group",
        description: "About it",
        semester: "Fall 2023",
        creator: "doc5",
        slug: expect.stringMatching(/^test-group-\d+$/),
        admins: { set: ["doc10", "doc11"] },
        managers: { set: ["doc12"] },
        members: { set: ["doc20", "doc21"] },
        droplets: { connect: ["doc1", "doc2"] },
        playlists: { connect: ["doc3", "doc4"] },
      });
      expect(revalidateTag).toHaveBeenCalledWith("groups");
    });

    it("defaults the semester and leaves out relations it wasn't given", async () => {
      fetchAPI.mockResolvedValue({ id: 124 });
      await createGroup({ groupName: "Minimal Group" });
      const data = sentBody("/groups");
      expect(data.semester).toBe("Open Membership");
      for (const key of [
        "admins",
        "managers",
        "members",
        "droplets",
        "playlists",
        "voyages",
      ]) {
        expect(data).not.toHaveProperty(key);
      }
    });

    it("rejects without revalidating when Strapi fails", async () => {
      fetchAPI.mockRejectedValue(new Error("Failed to create group"));
      await expect(createGroup({ groupName: "G" })).rejects.toThrow(
        "Failed to create group",
      );
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe("updateGroup", () => {
    it.each([
      [
        "every field",
        {
          groupName: "Updated",
          description: "New text",
          semester: "Spring 2024",
          isArchived: true,
          admins: [10, 11],
          managers: [12],
          memberIds: [20, 21],
          droplets: [{ id: 1 }, { id: 2 }],
          playlists: [{ id: 3 }, { id: 4 }],
        },
        {
          groupName: "Updated",
          description: "New text",
          semester: "Spring 2024",
          isArchived: true,
          admins: { set: ["doc10", "doc11"] },
          managers: { set: ["doc12"] },
          members: { set: ["doc20", "doc21"] },
          droplets: { set: ["doc1", "doc2"] },
          playlists: { set: ["doc3", "doc4"] },
        },
      ],
      [
        "only the fields given",
        { groupName: "Renamed", description: "New text" },
        { groupName: "Renamed", description: "New text" },
      ],
      [
        "an empty member list (clears the members)",
        { groupName: "Renamed", memberIds: [] },
        { groupName: "Renamed", members: { set: [] } },
      ],
    ])(
      "sends %s to the loaded group and revalidates",
      async (_n, input, expected) => {
        serve({}, { "/groups/doc1": { id: 1 } });
        expect(await updateGroup(1, input)).toEqual({
          ok: true,
          error: null,
          data: { id: 1 },
        });
        expect(sentBody("/groups/doc1")).toEqual(expected);
        expect(revalidateTag).toHaveBeenCalledWith("groups");
      },
    );

    it("rejects without revalidating when Strapi fails", async () => {
      serve({}, { "/groups/doc1": new Error("Failed to update group") });
      await expect(updateGroup(1, { groupName: "G" })).rejects.toThrow(
        "Failed to update group",
      );
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe("enrollUsers", () => {
    it("enrolls every member in the droplets and the playlists' droplets", async () => {
      serve({
        droplets: [{ id: 101 }, { id: 102 }],
        playlists: [{ id: 201, droplets: [{ id: 103 }, { id: 104 }] }],
      });
      await enrollUsers(1);
      const pairs = createEnrollmentDirect.mock.calls.map(
        ([user, droplet]) => `${user}-${droplet}`,
      );
      expect(pairs.sort()).toEqual(
        [10, 11]
          .flatMap((u) => [101, 102, 103, 104].map((d) => `${u}-${d}`))
          .sort(),
      );
      expect(enrollInPlaylist.mock.calls).toEqual([
        [201, 10],
        [201, 11],
      ]);
    });

    it("enrolls nobody in anything when the group has no droplets or playlists", async () => {
      serve({ droplets: [], playlists: [] });
      expect(await enrollUsers(1)).toEqual({
        ok: true,
        error: null,
        data: null,
      });
      expect(createEnrollmentDirect).not.toHaveBeenCalled();
      expect(enrollInPlaylist).not.toHaveBeenCalled();
    });
  });

  describe.each([
    ["assignDropletDueDate", assignDropletDueDate, "droplet"],
    ["assignPlaylistDueDate", assignPlaylistDueDate, "playlist"],
  ])("%s", (_n, assign, kind) => {
    const existingFor10 = {
      "/due-dates": [
        { id: 301, documentId: "ddDoc", authorized_user: { id: 10 } },
      ],
    };

    it("creates a due date for each member and revalidates", async () => {
      expect(await assign("2030-01-01", 1, 101)).toEqual({ success: true });
      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(
        global.fetch.mock.calls.map(([url, init]) => [init.method, url]),
      ).toEqual(
        Array(2).fill(["POST", expect.stringMatching(/\/api\/due-dates$/)]),
      );
      expect(
        [0, 1].map((i) => fetchedBody(i).data.authorized_user).sort(),
      ).toEqual(["doc10", "doc11"]);
      expect(revalidateTag).toHaveBeenCalledWith("due-dates");
    });

    it("looks up the group's existing rows for this item only", async () => {
      await assign("2030-01-01", 1, 101);
      expect(fetchAPI).toHaveBeenCalledWith(
        "/due-dates",
        expect.objectContaining({
          urlParams: expect.objectContaining({
            filters: {
              authorized_user: { id: { $in: [10, 11] } },
              [kind]: { id: { $eq: 101 } },
              group: { id: { $eq: 1 } },
            },
          }),
        }),
      );
    });

    it("updates an existing row in place (null clears it) and creates the rest", async () => {
      serve({}, existingFor10);
      expect(await assign(null, 1, 101)).toEqual({ success: true });
      const calls = global.fetch.mock.calls.map(([url, init]) => [
        init.method,
        url,
      ]);
      expect(calls).toContainEqual([
        "PUT",
        "http://test-api-url/api/due-dates/ddDoc",
      ]);
      expect(calls.filter(([method]) => method === "POST")).toHaveLength(1);
      const put = global.fetch.mock.calls.find(
        ([, init]) => init.method === "PUT",
      );
      expect(JSON.parse(put[1].body)).toEqual({ data: { dueDate: null } });
    });

    it("reports a failed create and doesn't revalidate", async () => {
      global.fetch.mockResolvedValue(makeFetchResponse({}, 500));
      expect(await assign("2030-01-01", 1, 101)).toEqual({
        success: false,
        error: "Failed to process due dates for some users",
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });

    it("revalidates when some writes worked and others failed", async () => {
      serve({}, existingFor10);
      global.fetch.mockImplementation(async (url) =>
        makeFetchResponse({}, url.includes("ddDoc") ? 500 : 200),
      );
      expect(await assign("2030-01-01", 1, 101)).toMatchObject({
        success: false,
      });
      expect(revalidateTag).toHaveBeenCalledWith("due-dates");
    });

    it("reports a network error", async () => {
      global.fetch.mockRejectedValue(new Error("down"));
      expect(await assign("2030-01-01", 1, 101)).toEqual({
        success: false,
        error: "Failed to process request",
      });
    });

    it("refuses a group with no members", async () => {
      serve({ members: [] });
      expect(await assign("2030-01-01", 1, 101)).toEqual({
        success: false,
        error: "No members found in the group",
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("getGroupDueDate", () => {
    it.each([
      [
        "a droplet",
        { id: 101, type: "video" },
        { droplet: { id: { $eq: 101 } } },
      ],
      ["a playlist", { id: 201 }, { playlist: { id: { $eq: 201 } } }],
    ])(
      "returns the first due date row for %s",
      async (_n, item, itemFilter) => {
        serve(
          {},
          { "/due-dates": [{ id: 1, dueDate: "2030-01-01" }, { id: 2 }] },
        );
        expect(await getGroupDueDate(item, 1)).toEqual({
          id: 1,
          dueDate: "2030-01-01",
        });
        expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
          urlParams: {
            filters: { group: { id: { $eq: 1 } }, ...itemFilter },
            pagination: { pageSize: 1 },
          },
        });
      },
    );

    it("returns undefined when there is no due date", async () => {
      expect(
        await getGroupDueDate({ id: 101, type: "video" }, 1),
      ).toBeUndefined();
    });

    it("returns the error and logs it when Strapi fails", async () => {
      const error = new Error("API error");
      serve({}, { "/due-dates": error });
      expect(await getGroupDueDate({ id: 101, type: "video" }, 1)).toEqual({
        success: false,
        error,
      });
      expect(console.error).toHaveBeenCalledWith(
        "Error getting due date:",
        error,
      );
    });
  });

  describe("getGroupDueDates", () => {
    const row = (id, dueDate) => ({ id, dueDate });

    beforeEach(() =>
      jest.useFakeTimers({ now: new Date("2026-11-09T15:30:00Z") }),
    );
    afterEach(() => jest.useRealTimers());

    it("asks for the upcoming and just-late rows, oldest first, from every page", async () => {
      const rows = [row(201, "2026-11-10"), row(202, "2026-11-11")];
      serve({}, { "/due-dates": rows });
      expect(await getGroupDueDates(1)).toEqual(rows);
      expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
        urlParams: {
          sort: ["dueDate:asc"],
          filters: {
            $and: [
              { group: { id: { $eq: 1 } } },
              // Two days before today's UTC midnight, so "Late!" still shows.
              { dueDate: { $gte: "2026-11-07T00:00:00.000Z" } },
            ],
          },
          populate: {
            droplet: { fields: ["id", "name", "slug"] },
            playlist: { fields: ["id", "name", "slug"] },
          },
          fields: ["dueDate"],
          pagination: { page: 1, pageSize: 1000 },
        },
        next: { tags: ["due-dates"], revalidate: 900 },
      });
    });

    it("returns the rows past the first page (ODY-626)", async () => {
      const pages = [
        Array.from({ length: 1000 }, (_, i) => row(i + 1, "2026-11-08")),
        Array.from({ length: 300 }, (_, i) => row(1001 + i, "2026-11-20")),
      ];
      serve(
        {},
        {
          "/due-dates": (opts) =>
            pages[opts.urlParams.pagination.page - 1] ?? [],
        },
      );
      const result = await getGroupDueDates(1);
      expect(result).toHaveLength(1300);
      expect(result.at(-1)).toEqual(pages[1].at(-1));
    });

    it("keeps the same cutoff all day, so the cached request is reused", async () => {
      await getGroupDueDates(1);
      jest.setSystemTime(new Date("2026-11-09T23:59:00Z"));
      await getGroupDueDates(1);
      const [first, second] = fetchAPI.mock.calls
        .filter(([path]) => path === "/due-dates")
        .map(([, config]) => config.urlParams.filters);
      expect(second).toEqual(first);
    });

    it("returns [] when there are none and rethrows a Strapi error", async () => {
      expect(await getGroupDueDates(1)).toEqual([]);
      serve({}, { "/due-dates": new Error("API error") });
      await expect(getGroupDueDates(1)).rejects.toThrow("API error");
    });
  });

  describe("getUserDueDates", () => {
    const itemPopulate = {
      droplet: { fields: ["id", "name", "slug"] },
      playlist: { fields: ["id", "name", "slug"] },
    };

    it("asks for the session user's rows, oldest first", async () => {
      const rows = [{ id: 201, dueDate: "2023-12-25" }];
      fetchAPI.mockResolvedValue(rows);
      expect(await getUserDueDates()).toEqual(rows);
      expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
        urlParams: {
          sort: ["dueDate:asc"],
          filters: { $and: [{ authorized_user: { id: { $eq: 5 } } }] },
          populate: {
            ...itemPopulate,
            group: { fields: ["id", "groupName", "slug"] },
          },
          fields: ["dueDate"],
          pagination: { page: 1, pageSize: 1000 },
        },
        next: { tags: ["due-dates"], revalidate: 900 },
      });
    });

    it.each([
      ["sort", { sort: ["dueDate:desc"] }, { sort: ["dueDate:desc"] }],
      [
        "fields",
        { fields: ["id", "createdAt"] },
        { fields: ["id", "createdAt", "dueDate"] },
      ],
    ])("passes a custom %s through", async (_n, args, expected) => {
      fetchAPI.mockResolvedValue([]);
      await getUserDueDates(args);
      expect(fetchAPI.mock.calls[0][1].urlParams).toMatchObject(expected);
    });

    it("reads every page, so the newest dates aren't cut off", async () => {
      const page = (from, count, dueDate) =>
        Array.from({ length: count }, (_, i) => ({ id: from + i, dueDate }));
      fetchAPI
        .mockResolvedValueOnce(page(1, 1000, "2024-01-01"))
        .mockResolvedValueOnce(page(1001, 5, "2026-12-01"));
      const result = await getUserDueDates();
      expect(result).toHaveLength(1005);
      expect(result.at(-1).dueDate).toBe("2026-12-01");
    });

    it("returns [] when there are none and rethrows a Strapi error", async () => {
      fetchAPI.mockResolvedValueOnce([]);
      expect(await getUserDueDates()).toEqual([]);
      fetchAPI.mockRejectedValueOnce(new Error("API error"));
      await expect(getUserDueDates()).rejects.toThrow("API error");
    });
  });

  describe("deleteGroup", () => {
    it("deletes the loaded group, returns Strapi's data and revalidates every tag", async () => {
      global.fetch.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
      expect(await deleteGroup(1)).toEqual({
        ok: true,
        error: null,
        data: { id: 1 },
      });
      expect(global.fetch.mock.calls[0][1].method).toBe("DELETE");
      for (const tag of [
        CACHE_TAGS.authors,
        CACHE_TAGS.allGroups,
        CACHE_TAGS.allDueDates,
        CACHE_TAGS.allUserDashboards,
      ]) {
        expect(revalidateTag).toHaveBeenCalledWith(tag);
      }
    });

    it("reports a database error and revalidates nothing when the request fails", async () => {
      global.fetch.mockRejectedValue(new Error("down"));
      expect(await deleteGroup(1)).toEqual({
        ok: false,
        error: "Database Error: Failed to Delete Group.",
        data: null,
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe("archiveGroup", () => {
    it.each([
      ["archives", true, { isArchived: true }],
      [
        "unarchives (and clears every personal archive)",
        false,
        { isArchived: false, users_archived: { set: [] } },
      ],
    ])(
      "%s the loaded group and revalidates",
      async (_n, archived, expected) => {
        expect(await archiveGroup({ id: 1 }, archived)).toEqual({
          success: true,
        });
        expect(fetchedBody(0)).toEqual({ data: expected });
        expect(revalidateTag).toHaveBeenCalledWith("groups");
      },
    );

    it("writes to the group it loaded, not a client documentId", async () => {
      serve({ documentId: "fetchedDoc" });
      await archiveGroup({ id: 1, documentId: "clientDoc" }, true);
      expect(fetchAPI.mock.calls[0][1].urlParams.filters).toEqual({
        id: { $eq: 1 },
      });
      expect(global.fetch.mock.calls[0][0]).toBe(
        "http://test-api-url/api/groups/fetchedDoc",
      );
    });

    it("returns a plain error string and revalidates nothing when Strapi refuses", async () => {
      global.fetch.mockResolvedValue(makeFetchResponse({}, 400));
      expect(await archiveGroup({ id: 1 }, true)).toEqual({
        success: false,
        error: "Failed to archive group",
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });
});
