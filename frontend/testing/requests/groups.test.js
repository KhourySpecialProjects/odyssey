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

jest.mock("../../lib/requests/authorized-user-server", () => ({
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

  describe("getManagedGroups", () => {
    it("should fetch and return groups managed by the authorized user", async () => {
      const authorizedUserId = 5;
      const mockManagedGroups = [
        {
          id: 1,
          groupName: "Test Group 1",
          slug: "test-group-1",
          semester: "Fall 2023",
          isArchived: false,
          members: [{ id: 10, email: "user1@northeastern.edu" }],
          admins: [{ id: 5, email: "admin@northeastern.edu" }],
          managers: [],
          creator: { id: 5, email: "admin@northeastern.edu" },
        },
      ];

      fetchAPI.mockResolvedValueOnce(mockManagedGroups);

      const result = await getManagedGroups(authorizedUserId);

      expect(result).toEqual(mockManagedGroups);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          sort: ["groupName:asc"],
          filters: {
            $or: [
              { creator: { id: { $eq: authorizedUserId } } },
              { admins: { id: { $eq: authorizedUserId } } },
              { managers: { id: { $eq: authorizedUserId } } },
            ],
          },
          populate: {
            members: {
              fields: ["id", "email"],
            },
            admins: {
              fields: ["id", "email"],
            },
            managers: {
              fields: ["id", "email"],
            },
            creator: {
              fields: ["id", "email"],
            },
          },
          fields: ["id", "groupName", "slug", "semester", "isArchived"],
          pagination: { pageSize: 25, page: 1 },
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should handle custom parameters", async () => {
      const authorizedUserId = 5;
      const customParams = {
        sort: ["semester:desc"],
        pagination: { pageSize: 50, page: 2 },
        fields: ["id", "groupName", "isArchived"],
      };

      fetchAPI.mockResolvedValueOnce([]);

      await getManagedGroups(authorizedUserId, customParams);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          sort: ["semester:desc"],
          pagination: { pageSize: 50, page: 2 },
          fields: ["id", "groupName", "isArchived"],
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const authorizedUserId = 5;

      fetchAPI.mockRejectedValueOnce(
        new Error("Failed to fetch managed groups"),
      );

      await expect(getManagedGroups(authorizedUserId)).rejects.toThrow(
        "Failed to fetch managed groups",
      );
    });
  });

  describe("getGroupBySlug", () => {
    it("should fetch and return a group by its slug", async () => {
      const slug = "test-group";
      const authorizedUserId = 5;
      const mockGroup = {
        id: 1,
        groupName: "Test Group",
        slug: "test-group",
        members: [{ id: 10, email: "user1@northeastern.edu" }],
        admins: [{ id: 5, email: "admin@northeastern.edu" }],
        managers: [],
        creator: { id: 5, email: "admin@northeastern.edu" },
      };

      fetchAPI.mockResolvedValueOnce([mockGroup]);

      const result = await getGroupBySlug(slug, authorizedUserId);

      expect(result).toEqual(mockGroup);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          filters: {
            slug: { $eq: slug },
            $or: [
              { creator: { id: { $eq: authorizedUserId } } },
              { admins: { id: { $eq: authorizedUserId } } },
              { managers: { id: { $eq: authorizedUserId } } },
            ],
          },
          populate: {
            members: {
              fields: ["id", "email"],
            },
            admins: {
              fields: ["id", "email"],
            },
            managers: {
              fields: ["id", "email"],
            },
            creator: {
              fields: ["id", "email"],
            },
          },
          pagination: {
            pageSize: 1,
            page: 1,
          },
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should return null if no group is found", async () => {
      const slug = "non-existent-group";
      const authorizedUserId = 5;

      fetchAPI.mockResolvedValueOnce([]);

      const result = await getGroupBySlug(slug, authorizedUserId);

      expect(result).toBeNull();
    });

    it("should use custom population options when provided", async () => {
      const slug = "test-group";
      const authorizedUserId = 5;
      const customPopulate = {
        members: {
          fields: ["id", "email", "firstName", "lastName"],
        },
        droplets: {
          fields: ["id", "name", "slug"],
        },
      };

      fetchAPI.mockResolvedValueOnce([]);

      await getGroupBySlug(slug, authorizedUserId, {
        populate: customPopulate,
      });

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          populate: customPopulate,
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const slug = "test-group";
      const authorizedUserId = 5;

      fetchAPI.mockRejectedValueOnce(
        new Error("Failed to fetch group by slug"),
      );

      await expect(getGroupBySlug(slug, authorizedUserId)).rejects.toThrow(
        "Failed to fetch group by slug",
      );
    });
  });

  describe("getGroupByID", () => {
    it("should fetch and return a group by its ID", async () => {
      const groupId = 1;
      const mockGroup = {
        id: 1,
        groupName: "Test Group",
        slug: "test-group",
        members: [
          {
            id: 10,
            email: "user1@northeastern.edu",
            playlists: [{ id: 1, name: "Playlist 1" }],
          },
        ],
        admins: [{ id: 5, email: "admin@northeastern.edu" }],
        managers: [],
        creator: { id: 5, email: "admin@northeastern.edu" },
        droplets: [{ id: 1 }],
        playlists: [
          {
            id: 1,
            name: "Playlist 1",
            slug: "playlist-1",
            droplets: [
              {
                id: 1,
                name: "Droplet 1",
                slug: "droplet-1",
                type: "skill",
                focusArea: "Programming",
              },
            ],
          },
        ],
      };

      fetchAPI.mockResolvedValueOnce([mockGroup]);

      const result = await getGroupByID(groupId);

      expect(result).toEqual(mockGroup);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          filters: {
            id: { $eq: groupId },
          },
          pagination: {
            pageSize: 1,
            page: 1,
          },
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should use custom population options when provided", async () => {
      const groupId = 1;
      const customPopulate = {
        members: {
          fields: ["id", "email"],
        },
      };

      fetchAPI.mockResolvedValueOnce([{ id: 1 }]);

      await getGroupByID(groupId, { populate: customPopulate });

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          populate: customPopulate,
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const groupId = 1;

      fetchAPI.mockRejectedValueOnce(new Error("Failed to fetch group by ID"));

      await expect(getGroupByID(groupId)).rejects.toThrow(
        "Failed to fetch group by ID",
      );
    });
  });

  describe("getUserGroups", () => {
    it("should fetch and return all groups the user belongs to", async () => {
      const authorizedUserId = 5;
      const mockUserGroups = [
        {
          id: 1,
          groupName: "Test Group 1",
          slug: "test-group-1",
          semester: "Fall 2023",
          isArchived: false,
        },
        {
          id: 2,
          groupName: "Test Group 2",
          slug: "test-group-2",
          semester: "Spring 2024",
          isArchived: false,
        },
      ];

      fetchAPI.mockResolvedValueOnce(mockUserGroups);

      const result = await getUserGroups(authorizedUserId);

      expect(result).toEqual(mockUserGroups);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          sort: ["groupName:asc"],
          filters: {
            $or: [
              { creator: { id: { $eq: authorizedUserId } } },
              { admins: { id: { $eq: authorizedUserId } } },
              { managers: { id: { $eq: authorizedUserId } } },
              { members: { id: { $eq: authorizedUserId } } },
            ],
          },
          fields: ["id", "groupName", "slug", "semester", "isArchived"],
          pagination: { pageSize: 100, page: 1 },
        }),
        next: { tags: ["groups", "user-groups-5"], revalidate: 900 },
      });
    });

    it("should handle custom parameters and additional filters", async () => {
      const authorizedUserId = 5;
      const customParams = {
        sort: ["semester:desc"],
        filters: {
          isArchived: { $eq: false },
        },
        pagination: { pageSize: 50, page: 2 },
      };

      fetchAPI.mockResolvedValueOnce([]);

      await getUserGroups(authorizedUserId, customParams);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          sort: ["semester:desc"],
          filters: {
            isArchived: { $eq: false },
            $or: expect.any(Array),
          },
          pagination: { pageSize: 50, page: 2 },
        }),
        next: { tags: ["groups", "user-groups-5"], revalidate: 900 },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const authorizedUserId = 5;

      fetchAPI.mockRejectedValueOnce(new Error("Failed to fetch user groups"));

      await expect(getUserGroups(authorizedUserId)).rejects.toThrow(
        "Failed to fetch user groups",
      );
    });

    // Guards ODY-484 Refresh: every page fetched by getUserGroups must carry the per-user tag,
    // or refreshUserGroups() only clears some pages (see ODY-485's page loop). The mock
    // deliberately serves a full first page sized from the request's pageSize and then an
    // empty page, so a future page loop (ODY-485) fetches more than once and this test can
    // catch a page that's missing the tag.
    describe("every-call tag safeguard", () => {
      afterEach(() => {
        fetchAPI.mockReset();
      });

      it("should tag every fetchAPI call with the caller's per-user tag", async () => {
        const authorizedUserId = 5;
        let served = 0;
        fetchAPI.mockImplementation(async (_path, opts) => {
          const size = opts?.urlParams?.pagination?.pageSize ?? 25;
          return served++ === 0
            ? Array.from({ length: size }, (_, i) => ({ id: i + 1 }))
            : [];
        });

        await getUserGroups(authorizedUserId);

        expect(fetchAPI.mock.calls.length).toBeGreaterThan(0);
        expect(
          fetchAPI.mock.calls.every(
            ([, opts]) =>
              opts?.next?.tags?.includes("user-groups-5") &&
              opts.next.tags.includes("groups"),
          ),
        ).toBe(true);
      });

      it("should tag every fetchAPI call with the caller's per-user tag when an explicit page is requested (ODY-485 explicit-page path)", async () => {
        const authorizedUserId = 5;
        let served = 0;
        fetchAPI.mockImplementation(async (_path, opts) => {
          const size = opts?.urlParams?.pagination?.pageSize ?? 25;
          return served++ === 0
            ? Array.from({ length: size }, (_, i) => ({ id: i + 1 }))
            : [];
        });

        await getUserGroups(authorizedUserId, {
          pagination: { page: 2, pageSize: 25 },
        });

        expect(fetchAPI.mock.calls.length).toBeGreaterThan(0);
        expect(
          fetchAPI.mock.calls.every(
            ([, opts]) =>
              opts?.next?.tags?.includes("user-groups-5") &&
              opts.next.tags.includes("groups"),
          ),
        ).toBe(true);
      });
    });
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

  describe("updateGroupMembers", () => {
    it("should update group members by connecting new users", async () => {
      const groupId = 1;
      const updates = {
        connect: { role: "members", userIds: [10, 11] },
      };

      const mockUpdatedGroup = {
        id: 1,
        groupName: "Test Group",
        members: [
          { id: 10, email: "user10@northeastern.edu" },
          { id: 11, email: "user11@northeastern.edu" },
        ],
      };

      fetchAPI.mockResolvedValueOnce(mockUpdatedGroup);

      const result = await updateGroupMembers(groupId, updates);

      expect(result).toEqual(mockUpdatedGroup);
      expect(revalidateTag).toHaveBeenCalledWith("groups");

      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              members: { connect: ["doc10", "doc11"] },
            },
          }),
        },
      });
    });

    it("should update group members by disconnecting users", async () => {
      const groupId = 1;
      const updates = {
        disconnect: { role: "managers", userIds: [15] },
      };

      const mockUpdatedGroup = {
        id: 1,
        groupName: "Test Group",
        managers: [],
      };

      fetchAPI.mockResolvedValueOnce(mockUpdatedGroup);

      await updateGroupMembers(groupId, updates);

      expect(revalidateTag).toHaveBeenCalledWith("groups");
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              managers: { disconnect: ["doc15"] },
            },
          }),
        },
      });
    });

    it("should handle both connecting and disconnecting users in a single update", async () => {
      const groupId = 1;
      const updates = {
        connect: { role: "admins", userIds: [20] },
        disconnect: { role: "members", userIds: [5] },
      };

      fetchAPI.mockResolvedValueOnce({ id: 1 });

      await updateGroupMembers(groupId, updates);

      expect(revalidateTag).toHaveBeenCalledWith("groups");
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              admins: { connect: ["doc20"] },
              members: { disconnect: ["doc5"] },
            },
          }),
        },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const groupId = 1;
      const updates = {
        connect: { role: "members", userIds: [10] },
      };

      fetchAPI.mockRejectedValueOnce(
        new Error("Failed to update group members"),
      );

      await expect(updateGroupMembers(groupId, updates)).rejects.toThrow(
        "Failed to update group members",
      );
    });
  });

  describe("addGroupMembers", () => {
    it("should add members to a group with default role", async () => {
      const groupId = 1;
      const userIds = [10, 11];
      const mockUpdatedGroup = {
        id: 1,
        groupName: "Test Group",
        members: [
          { id: 10, email: "user10@northeastern.edu" },
          { id: 11, email: "user11@northeastern.edu" },
        ],
      };

      fetchAPI.mockResolvedValueOnce(mockUpdatedGroup);

      const result = await addGroupMembers(groupId, userIds);

      expect(result).toEqual(mockUpdatedGroup);
      expect(revalidateTag).toHaveBeenCalledWith("groups");

      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              members: { connect: userIds.map((id) => `doc${id}`) },
            },
          }),
        },
      });
    });

    it("should add users with a specified role", async () => {
      const groupId = 1;
      const userIds = [15];
      const role = "admins";

      fetchAPI.mockResolvedValueOnce({ id: 1 });

      await addGroupMembers(groupId, userIds, role);

      expect(revalidateTag).toHaveBeenCalledWith("groups");
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              admins: { connect: userIds.map((id) => `doc${id}`) },
            },
          }),
        },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const groupId = 1;
      const userIds = [10];

      fetchAPI.mockRejectedValueOnce(new Error("Failed to add group members"));

      await expect(addGroupMembers(groupId, userIds)).rejects.toThrow(
        "Failed to add group members",
      );
    });
  });

  describe("removeGroupMembers", () => {
    it("should remove members from a group with default role", async () => {
      const groupId = 1;
      const userIds = [10, 11];
      const mockUpdatedGroup = {
        id: 1,
        groupName: "Test Group",
        members: [],
      };

      fetchAPI.mockResolvedValueOnce(mockUpdatedGroup);

      const result = await removeGroupMembers(groupId, userIds);

      expect(result).toEqual(mockUpdatedGroup);
      expect(revalidateTag).toHaveBeenCalledWith("groups");

      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              members: { disconnect: userIds.map((id) => `doc${id}`) },
            },
          }),
        },
      });
    });

    it("should remove users from a specified role", async () => {
      const groupId = 1;
      const userIds = [15];
      const role = "managers";

      fetchAPI.mockResolvedValueOnce({ id: 1 });

      await removeGroupMembers(groupId, userIds, role);

      expect(revalidateTag).toHaveBeenCalledWith("groups");
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: JSON.stringify({
            data: {
              managers: { disconnect: userIds.map((id) => `doc${id}`) },
            },
          }),
        },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const groupId = 1;
      const userIds = [10];

      fetchAPI.mockRejectedValueOnce(
        new Error("Failed to remove group members"),
      );

      await expect(removeGroupMembers(groupId, userIds)).rejects.toThrow(
        "Failed to remove group members",
      );
    });
  });

  describe("changeGroupMemberRole", () => {
    it("should change a user's role within a group", async () => {
      const groupId = 1;
      const userId = 5;
      const fromRole = "members";
      const toRole = "managers";

      const mockUpdatedGroup = {
        id: 1,
        groupName: "Test Group",
        members: [],
        managers: [{ id: 5, email: "user5@northeastern.edu" }],
      };

      fetchAPI.mockResolvedValueOnce(mockUpdatedGroup);

      const result = await changeGroupMemberRole(
        groupId,
        userId,
        fromRole,
        toRole,
      );

      expect(result).toEqual(mockUpdatedGroup);
      expect(revalidateTag).toHaveBeenCalledWith("groups");

      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: expect.stringContaining(
            `"members":{"disconnect":["doc${userId}"]}`,
          ),
        },
      });
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: expect.stringContaining(
            `"managers":{"connect":["doc${userId}"]}`,
          ),
        },
      });
    });

    it("should handle changing from admin to member role", async () => {
      const groupId = 1;
      const userId = 5;
      const fromRole = "admins";
      const toRole = "members";

      fetchAPI.mockResolvedValueOnce({ id: 1 });

      await changeGroupMemberRole(groupId, userId, fromRole, toRole);

      expect(revalidateTag).toHaveBeenCalledWith("groups");
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: expect.stringContaining(
            `"admins":{"disconnect":["doc${userId}"]}`,
          ),
        },
      });
      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: expect.stringContaining(
            `"members":{"connect":["doc${userId}"]}`,
          ),
        },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const groupId = 1;
      const userId = 5;
      const fromRole = "members";
      const toRole = "admins";

      fetchAPI.mockRejectedValueOnce(new Error("Failed to change member role"));

      await expect(
        changeGroupMemberRole(groupId, userId, fromRole, toRole),
      ).rejects.toThrow("Failed to change member role");
    });
  });

  describe("createGroup", () => {
    it("should create a new group with all provided fields", async () => {
      const authorizedUserId = 5;
      const groupData = {
        groupName: "Test Group",
        description: "A test group description",
        semester: "Fall 2023",
        initialMembers: {
          admins: [10, 11],
          managers: [12],
          memberIds: [20, 21],
        },
        droplets: [1, 2],
        playlists: [3, 4],
      };

      const mockCreatedGroup = {
        id: 123,
        groupName: "Test Group",
        description: "A test group description",
        semester: "Fall 2023",
        slug: "random-slug-12345",
      };

      fetchAPI.mockResolvedValueOnce(mockCreatedGroup);

      const result = await createGroup(authorizedUserId, groupData);

      expect(result).toEqual(mockCreatedGroup);
      expect(revalidateTag).toHaveBeenCalledWith("groups");

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        options: {
          method: "POST",
          body: expect.any(String),
        },
      });

      const actualBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);

      expect(actualBody.data).toHaveProperty("groupName", "Test Group");
      expect(actualBody.data).toHaveProperty(
        "description",
        "A test group description",
      );
      expect(actualBody.data).toHaveProperty("semester", "Fall 2023");
      expect(actualBody.data).toHaveProperty("creator", "doc5");
      expect(actualBody.data).toHaveProperty(
        "slug",
        expect.stringMatching(/test-group-\d+/),
      );

      expect(actualBody.data.admins).toHaveProperty("set", ["doc10", "doc11"]);
      expect(actualBody.data.managers).toHaveProperty("set", ["doc12"]);
      expect(actualBody.data.members.set).toEqual(["doc20", "doc21"]);

      expect(actualBody.data.droplets).toHaveProperty("connect");
      expect(actualBody.data.droplets.connect).toEqual(["doc1", "doc2"]);
      expect(actualBody.data.playlists).toHaveProperty("connect");
      expect(actualBody.data.playlists.connect).toEqual(["doc3", "doc4"]);
    });

    it("should use default semester when not provided", async () => {
      const authorizedUserId = 5;
      const groupData = {
        groupName: "Minimal Group",
      };

      const mockCreatedGroup = {
        id: 124,
        groupName: "Minimal Group",
        slug: "random-slug-67890",
        semester: "Open Membership",
      };

      fetchAPI.mockResolvedValueOnce(mockCreatedGroup);

      const result = await createGroup(authorizedUserId, groupData);

      expect(result).toEqual(mockCreatedGroup);
      expect(revalidateTag).toHaveBeenCalledWith("groups");

      const requestBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
      expect(requestBody.data).toHaveProperty("groupName", "Minimal Group");
      expect(requestBody.data).toHaveProperty("semester", "Open Membership");
      expect(requestBody.data).toHaveProperty("creator", "doc5");
      expect(requestBody.data).not.toHaveProperty("droplets");
      expect(requestBody.data).not.toHaveProperty("playlists");
    });

    it("should create a group with memberIds", async () => {
      const authorizedUserId = 5;
      const groupData = {
        groupName: "Test Group",
        initialMembers: {
          memberIds: [30, 31],
        },
      };

      fetchAPI.mockResolvedValueOnce({ id: 125, groupName: "Test Group" });

      await createGroup(authorizedUserId, groupData);

      expect(revalidateTag).toHaveBeenCalledWith("groups");

      const requestBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
      expect(requestBody.data.members.set).toEqual(["doc30", "doc31"]);
    });

    it("should handle errors during group creation", async () => {
      const authorizedUserId = 5;
      const groupData = {
        groupName: "Error Group",
      };

      fetchAPI.mockRejectedValueOnce(new Error("Failed to create group"));

      await expect(createGroup(authorizedUserId, groupData)).rejects.toThrow(
        "Failed to create group",
      );
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe("getGroupBySlugV2", () => {
    it("should fetch a group by slug with default parameters", async () => {
      const slug = "test-group";
      const mockGroup = {
        id: 1,
        groupName: "Test Group",
        slug: "test-group",
        members: [
          {
            id: 10,
            firstName: "Test",
            lastName: "User",
            email: "test@northeastern.edu",
            profilePhoto: "photo.jpg",
          },
        ],
        droplets: [
          {
            id: 1,
            name: "Test Droplet",
            slug: "test-droplet",
            status: "published",
            focusArea: "Programming",
            type: "skill",
            lessons: [
              { id: 101, name: "Lesson 1", slug: "lesson-1", type: "video" },
            ],
          },
        ],
        playlists: [
          {
            id: 2,
            name: "Test Playlist",
            slug: "test-playlist",
            isPublic: true,
            droplets: [
              {
                id: 1,
                name: "Test Droplet",
                slug: "test-droplet",
                type: "skill",
              },
            ],
          },
        ],
      };

      fetchAPI.mockResolvedValueOnce([mockGroup]);

      const result = await getGroupBySlugV2(slug);

      expect(result).toEqual(mockGroup);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: {
          filters: {
            slug: { $eq: slug },
          },
          populate: expect.objectContaining({
            members: expect.objectContaining({
              fields: expect.arrayContaining([
                "id",
                "email",
                "firstName",
                "lastName",
                "profilePhoto",
              ]),
            }),
            droplets: expect.objectContaining({
              fields: expect.arrayContaining([
                "id",
                "name",
                "slug",
                "status",
                "focusArea",
                "type",
              ]),
              populate: expect.objectContaining({
                lessons: expect.any(Object),
              }),
            }),
            playlists: expect.objectContaining({
              fields: expect.arrayContaining([
                "id",
                "name",
                "slug",
                "isPublic",
              ]),
              populate: expect.objectContaining({
                droplets: expect.any(Object),
              }),
            }),
          }),
          fields: ["*", "dropletDueDates"],
        },
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should return null if no group is found", async () => {
      const slug = "non-existent-group";

      fetchAPI.mockResolvedValueOnce([]);

      const result = await getGroupBySlugV2(slug);

      expect(result).toBeNull();
    });

    it("should use custom populate and fields options when provided", async () => {
      const slug = "test-group";
      const customParams = {
        populate: {
          members: {
            fields: ["id", "email", "isEnabled"],
          },
        },
        fields: ["id", "groupName", "createdAt"],
      };

      fetchAPI.mockResolvedValueOnce([{ id: 1 }]);

      await getGroupBySlugV2(slug, customParams);

      expect(fetchAPI).toHaveBeenCalledWith("/groups", {
        urlParams: expect.objectContaining({
          populate: customParams.populate,
          fields: customParams.fields,
        }),
        next: { tags: ["groups"], revalidate: 900 },
      });
    });

    it("should handle errors from fetchAPI", async () => {
      const slug = "error-group";

      fetchAPI.mockRejectedValueOnce(
        new Error("Failed to fetch group by slug"),
      );

      await expect(getGroupBySlugV2(slug)).rejects.toThrow(
        "Failed to fetch group by slug",
      );
    });
  });

  describe("updateGroup", () => {
    it("should update a group with all available fields", async () => {
      const groupId = 1;
      const updateData = {
        groupName: "Updated Group",
        description: "Updated description",
        semester: "Spring 2024",
        isArchived: true,
        admins: [10, 11],
        managers: [12],
        memberIds: [20, 21],
        droplets: [
          { id: 1, name: "Droplet 1" },
          { id: 2, name: "Droplet 2" },
        ],
        playlists: [
          { id: 3, name: "Playlist 1" },
          { id: 4, name: "Playlist 2" },
        ],
      };

      const mockUpdatedGroup = {
        id: 1,
        groupName: "Updated Group",
        description: "Updated description",
        semester: "Spring 2024",
        isArchived: true,
      };

      fetchAPI.mockResolvedValueOnce(mockUpdatedGroup);

      const result = await updateGroup(groupId, updateData);

      expect(result).toEqual(mockUpdatedGroup);

      expect(fetchAPI).toHaveBeenCalledWith(`/groups/doc${groupId}`, {
        options: {
          method: "PUT",
          body: expect.any(String),
        },
      });

      expect(revalidateTag).toHaveBeenCalledWith("groups");

      const requestBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);

      expect(requestBody.data).toHaveProperty("groupName", "Updated Group");
      expect(requestBody.data).toHaveProperty(
        "description",
        "Updated description",
      );
      expect(requestBody.data).toHaveProperty("semester", "Spring 2024");
      expect(requestBody.data).toHaveProperty("isArchived", true);

      expect(requestBody.data.admins.set).toEqual(["doc10", "doc11"]);
      expect(requestBody.data.managers.set).toEqual(["doc12"]);
      expect(requestBody.data.members.set).toEqual(["doc20", "doc21"]);
      expect(requestBody.data.droplets.set).toEqual(["doc1", "doc2"]);
      expect(requestBody.data.playlists.set).toEqual(["doc3", "doc4"]);
    });

    it("should update only specified fields", async () => {
      const groupId = 1;
      const partialUpdateData = {
        groupName: "Renamed Group",
        description: "New description",
      };

      fetchAPI.mockResolvedValueOnce({
        id: 1,
        groupName: "Renamed Group",
        description: "New description",
      });

      await updateGroup(groupId, partialUpdateData);

      expect(revalidateTag).toHaveBeenCalledWith("groups");

      const requestBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
      expect(requestBody.data).toHaveProperty("groupName", "Renamed Group");
      expect(requestBody.data).toHaveProperty("description", "New description");
      expect(requestBody.data).not.toHaveProperty("semester");
      expect(requestBody.data).not.toHaveProperty("isArchived");
      expect(requestBody.data).not.toHaveProperty("admins");
      expect(requestBody.data).not.toHaveProperty("managers");
      expect(requestBody.data).not.toHaveProperty("members");
      expect(requestBody.data).not.toHaveProperty("droplets");
      expect(requestBody.data).not.toHaveProperty("playlists");
    });

    it("should handle empty memberIds array", async () => {
      const groupId = 1;
      const updateData = {
        groupName: "Updated Group",
        memberIds: [],
      };

      fetchAPI.mockResolvedValueOnce({ id: 1, groupName: "Updated Group" });

      await updateGroup(groupId, updateData);

      expect(revalidateTag).toHaveBeenCalledWith("groups");

      const requestBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
      expect(requestBody.data).toHaveProperty("groupName", "Updated Group");
      expect(requestBody.data).toHaveProperty("members");
      expect(requestBody.data.members).toHaveProperty("set");
      expect(requestBody.data.members.set).toEqual([]);
    });

    it("should handle memberIds with multiple users", async () => {
      const groupId = 1;
      const updateData = {
        memberIds: [101, 102],
      };

      fetchAPI.mockResolvedValueOnce({ id: 1 });

      await updateGroup(groupId, updateData);

      expect(revalidateTag).toHaveBeenCalledWith("groups");

      const requestBody = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
      expect(requestBody.data.members.set).toEqual(["doc101", "doc102"]);
    });

    it("should handle errors during update", async () => {
      const groupId = 1;
      const updateData = {
        groupName: "Error Group",
      };

      fetchAPI.mockRejectedValueOnce(new Error("Failed to update group"));

      await expect(updateGroup(groupId, updateData)).rejects.toThrow(
        "Failed to update group",
      );
      // revalidation should NOT happen when the update fails
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe("enrollUsers", () => {
    it("should enroll all members in all droplets and playlists", async () => {
      const mockGroup = {
        id: 1,
        groupName: "Test Group",
        members: [
          { id: 10, email: "member1@northeastern.edu" },
          { id: 11, email: "member2@northeastern.edu" },
        ],
        droplets: [
          { id: 101, name: "Droplet 1" },
          { id: 102, name: "Droplet 2" },
        ],
        playlists: [
          {
            id: 201,
            name: "Playlist 1",
            droplets: [
              { id: 103, name: "Playlist Droplet 1" },
              { id: 104, name: "Playlist Droplet 2" },
            ],
          },
        ],
      };

      fetchAPI.mockResolvedValue([]); // return empty enrollments
      createEnrollmentDirect.mockResolvedValue({ id: 1, ok: true });
      enrollInPlaylist.mockResolvedValue({ success: true });

      await enrollUsers(mockGroup);

      // Verify createEnrollmentDirect was called for each member-droplet pair
      // - 2 members × 2 direct droplets = 4 calls
      // - 2 members × 2 playlist droplets = 4 more calls
      // Total: 8 calls
      expect(createEnrollmentDirect).toHaveBeenCalledTimes(8);

      expect(createEnrollmentDirect).toHaveBeenCalledWith(10, 101);
      expect(createEnrollmentDirect).toHaveBeenCalledWith(10, 102);
      expect(createEnrollmentDirect).toHaveBeenCalledWith(11, 101);
      expect(createEnrollmentDirect).toHaveBeenCalledWith(11, 102);

      expect(enrollInPlaylist).toHaveBeenCalledTimes(2);
      expect(enrollInPlaylist).toHaveBeenCalledWith(201, 10);
      expect(enrollInPlaylist).toHaveBeenCalledWith(201, 11);

      expect(createEnrollmentDirect).toHaveBeenCalledWith(10, 103);
      expect(createEnrollmentDirect).toHaveBeenCalledWith(10, 104);
    });

    it("should handle empty members array", async () => {
      const mockGroup = {
        id: 1,
        groupName: "Empty Group",
        members: [],
        droplets: [{ id: 101 }],
        playlists: [{ id: 201 }],
      };

      await enrollUsers(mockGroup);

      expect(createEnrollmentDirect).not.toHaveBeenCalled();
      expect(enrollInPlaylist).not.toHaveBeenCalled();
    });

    it("should handle empty droplets and playlists arrays", async () => {
      const mockGroup = {
        id: 1,
        groupName: "No Content Group",
        members: [{ id: 10, email: "member@northeastern.edu" }],
        droplets: [],
        playlists: [],
      };

      await enrollUsers(mockGroup);

      expect(createEnrollmentDirect).not.toHaveBeenCalled();
      expect(enrollInPlaylist).not.toHaveBeenCalled();
    });

    it("should handle enrollment errors and continue processing", async () => {
      const mockGroup = {
        id: 1,
        groupName: "Test Group",
        members: [{ id: 10, email: "member@northeastern.edu" }],
        droplets: [{ id: 101 }, { id: 102 }],
        playlists: [],
      };

      fetchAPI.mockResolvedValue([]); // return empty enrollments
      createEnrollmentDirect
        .mockRejectedValueOnce(new Error("Enrollment failed"))
        .mockResolvedValueOnce({ id: 1, success: true });

      await enrollUsers(mockGroup);

      expect(createEnrollmentDirect).toHaveBeenCalledTimes(2);
      expect(createEnrollmentDirect).toHaveBeenCalledWith(10, 101);
      expect(createEnrollmentDirect).toHaveBeenCalledWith(10, 102);
    });
  });

  describe("assignDropletDueDate", () => {
    beforeEach(() => {
      jest.clearAllMocks();
      jest.resetAllMocks();

      process.env.NEXT_PUBLIC_STRAPI_API_URL = "http://test-api-url";
      process.env.STRAPI_ACCESS_TOKEN = "test-token";
      // resetAllMocks wipes the global documentId mock
      installDocumentIdMock();
    });

    it("should update existing due dates if they already exist", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [{ id: 10, email: "member@northeastern.edu" }],
      };
      const mockDroplet = { id: 101, name: "Test Droplet" };

      fetchAPI.mockResolvedValueOnce([
        {
          id: 201,
          authorized_user: { id: 10 },
          dueDate: "2023-10-15",
        },
      ]);

      global.fetch.mockResolvedValueOnce({
        ok: true,
      });

      const result = await assignDropletDueDate(date, mockGroup, mockDroplet);

      expect(result).toEqual({ success: true });
      expect(revalidateTag).toHaveBeenCalledWith("due-dates");

      expect(global.fetch).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("/api/due-dates/doc201"),
        expect.objectContaining({
          method: "PUT",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            Authorization: expect.stringContaining("Bearer"),
          }),
          body: JSON.stringify({
            data: {
              dueDate: date,
            },
          }),
        }),
      );
    });

    it("should handle empty group members array", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [],
      };
      const mockDroplet = { id: 101 };

      const result = await assignDropletDueDate(date, mockGroup, mockDroplet);

      expect(result).toEqual({
        success: false,
        error: "No members found in the group",
      });

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("should handle API failure when creating due dates", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [{ id: 10, email: "member@northeastern.edu" }],
      };
      const mockDroplet = { id: 101 };

      fetchAPI.mockResolvedValueOnce([]);

      global.fetch.mockResolvedValueOnce({
        ok: false,
        text: async () => "Server error",
      });

      const result = await assignDropletDueDate(date, mockGroup, mockDroplet);

      expect(result).toEqual({
        success: false,
        error: "Failed to process due dates for some users",
      });

      expect(console.error).toHaveBeenCalled();
    });

    it("should revalidate when some members succeed and some fail", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [
          { id: 10, email: "member1@northeastern.edu" },
          { id: 11, email: "member2@northeastern.edu" },
        ],
      };
      const mockDroplet = { id: 101 };

      fetchAPI.mockResolvedValueOnce([]);

      // Both members run in parallel via Promise.all, so use a call counter
      let fetchCallCount = 0;
      global.fetch.mockImplementation(async (url, options) => {
        fetchCallCount++;
        const urlStr = String(url);

        // POST calls — first POST succeeds, second fails
        if (options?.method === "POST") {
          const body = JSON.parse(options.body);
          if (body.data.authorized_user === "doc10") {
            return { ok: true };
          } else {
            return { ok: false, text: async () => "Server error" };
          }
        }

        return { ok: true };
      });

      const result = await assignDropletDueDate(date, mockGroup, mockDroplet);

      expect(result).toEqual({
        success: false,
        error: "Failed to process due dates for some users",
      });

      // Revalidation should still happen because member 10 succeeded
      expect(revalidateTag).toHaveBeenCalledWith("due-dates");
    });

    it("should handle network errors", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [{ id: 10, email: "member@northeastern.edu" }],
      };
      const mockDroplet = { id: 101 };

      fetchAPI.mockRejectedValueOnce(new Error("Network failure"));

      const result = await assignDropletDueDate(date, mockGroup, mockDroplet);

      expect(result).toEqual({
        success: false,
        error: "Failed to process request",
      });

      expect(console.error).toHaveBeenCalled();
    });
  });

  describe("assignPlaylistDueDate", () => {
    beforeEach(() => {
      jest.clearAllMocks();
      jest.resetAllMocks();

      process.env.NEXT_PUBLIC_STRAPI_API_URL = "http://test-api-url";
      process.env.STRAPI_ACCESS_TOKEN = "test-token";
      // resetAllMocks wipes the global documentId mock
      installDocumentIdMock();
    });

    it("should create new due dates when none exist", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [{ id: 10, email: "member@northeastern.edu" }],
      };
      const mockPlaylist = { id: 201, name: "Test Playlist" };

      fetchAPI.mockResolvedValueOnce([]);

      global.fetch.mockResolvedValueOnce({
        ok: true,
      });

      const result = await assignPlaylistDueDate(date, mockGroup, mockPlaylist);

      expect(result).toEqual({ success: true });
      expect(revalidateTag).toHaveBeenCalledWith("due-dates");
    });

    it("should handle empty group members array", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [],
      };
      const mockPlaylist = { id: 201 };

      const result = await assignPlaylistDueDate(date, mockGroup, mockPlaylist);

      expect(result).toEqual({
        success: false,
        error: "No members found in the group",
      });

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("should handle API failure when creating due dates", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [{ id: 10, email: "member@northeastern.edu" }],
      };
      const mockPlaylist = { id: 201 };

      fetchAPI.mockResolvedValueOnce([]);

      global.fetch.mockResolvedValueOnce({
        ok: false,
        text: async () => "Server error",
      });

      const result = await assignPlaylistDueDate(date, mockGroup, mockPlaylist);

      expect(result).toEqual({
        success: false,
        error: "Failed to process due dates for some users",
      });

      expect(console.error).toHaveBeenCalled();
    });

    it("should revalidate when some members succeed and some fail", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [
          { id: 10, email: "member1@northeastern.edu" },
          { id: 11, email: "member2@northeastern.edu" },
        ],
      };
      const mockPlaylist = { id: 201 };

      fetchAPI.mockResolvedValueOnce([]);

      // Both members run in parallel via Promise.all, so use mockImplementation
      global.fetch.mockImplementation(async (url, options) => {
        const urlStr = String(url);

        // POST calls — first POST succeeds, second fails
        if (options?.method === "POST") {
          const body = JSON.parse(options.body);
          if (body.data.authorized_user === "doc10") {
            return { ok: true };
          } else {
            return { ok: false, text: async () => "Server error" };
          }
        }

        return { ok: true };
      });

      const result = await assignPlaylistDueDate(date, mockGroup, mockPlaylist);

      expect(result).toEqual({
        success: false,
        error: "Failed to process due dates for some users",
      });

      // Revalidation should still happen because member 10 succeeded
      expect(revalidateTag).toHaveBeenCalledWith("due-dates");
    });

    it("should handle network errors", async () => {
      const date = "2023-12-31";
      const mockGroup = {
        id: 1,
        members: [{ id: 10, email: "member@northeastern.edu" }],
      };
      const mockPlaylist = { id: 201 };

      fetchAPI.mockRejectedValueOnce(new Error("Network failure"));

      const result = await assignPlaylistDueDate(date, mockGroup, mockPlaylist);

      expect(result).toEqual({
        success: false,
        error: "Failed to process request",
      });

      expect(console.error).toHaveBeenCalled();
    });
    /*
        it("should set null due date to clear existing due dates", async () => {
          // Setup test data
          const date = null; // Setting null date to clear
          const mockGroup = {
            id: 1,
            members: [{ id: 10, email: "member@northeastern.edu" }]
          };
          const mockPlaylist = { id: 201, name: "Test Playlist" };
    
          // Mock existing due date found, updating it to null
          global.fetch
            // First fetch: check for existing due dates
            .mockResolvedValueOnce({
              json: async () => ({ 
                data: [{ 
                  id: 301,
                  attributes: {
                    dueDate: "2023-10-15" // Existing date to be cleared
                  }
                }] 
              })
            })
            // Second fetch: update existing due date to null
            .mockResolvedValueOnce({
              ok: true
            });
    
          // Execute the function
          const result = await assignPlaylistDueDate(date, mockGroup, mockPlaylist);
    
          // Verify the result
          expect(result).toEqual({ success: true });
    
          // Verify API call for updating the due date to null
          expect(global.fetch).toHaveBeenNthCalledWith(
            2,
            "http://test-api-url/api/due-dates/301",
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer test-token",
              },
              body: JSON.stringify({
                data: {
                  dueDate: null
                }
              })
            }
          );
        });
        */
  });

  describe("getGroupDueDate", () => {
    it("should fetch due date for a droplet in a group", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockDroplet = { id: 101, name: "Test Droplet", type: "video" };
      const mockDueDate = {
        id: 201,
        dueDate: "2023-12-25",
        group: { id: 1 },
        droplet: { id: 101 },
      };

      fetchAPI.mockResolvedValueOnce([mockDueDate]);

      const result = await getGroupDueDate(mockDroplet, mockGroup);

      expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
        urlParams: {
          filters: {
            group: { id: { $eq: 1 } },
            droplet: { id: { $eq: 101 } },
          },
          // Only the first row is read (ODY-720).
          pagination: { pageSize: 1 },
        },
      });

      expect(result).toEqual(mockDueDate);
    });

    it("should return first due date when multiple exist for droplet", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockDroplet = { id: 101, name: "Test Droplet", type: "video" };
      const mockDueDates = [
        {
          id: 201,
          dueDate: "2023-12-25",
          group: { id: 1 },
          droplet: { id: 101 },
        },
        {
          id: 202,
          dueDate: "2023-12-26",
          group: { id: 1 },
          droplet: { id: 101 },
        },
      ];

      fetchAPI.mockResolvedValueOnce(mockDueDates);

      const result = await getGroupDueDate(mockDroplet, mockGroup);

      expect(result).toEqual(mockDueDates[0]);
    });

    it("should fetch due date for a playlist in a group", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockPlaylist = { id: 201, name: "Test Playlist" };
      const mockDueDate = {
        id: 301,
        dueDate: "2023-12-25",
        group: { id: 1 },
        playlist: { id: 201 },
      };

      fetchAPI.mockResolvedValueOnce([mockDueDate]);

      const result = await getGroupDueDate(mockPlaylist, mockGroup);

      expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
        urlParams: {
          filters: {
            group: { id: { $eq: 1 } },
            playlist: { id: { $eq: 201 } },
          },
          pagination: { pageSize: 1 },
        },
      });

      expect(result).toEqual(mockDueDate);
    });

    it("should return undefined when no due dates exist", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockDroplet = { id: 101, name: "Test Droplet", type: "video" };

      fetchAPI.mockResolvedValueOnce([]);

      const result = await getGroupDueDate(mockDroplet, mockGroup);

      expect(result).toBeUndefined();
    });

    it("should handle API errors", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockDroplet = { id: 101, name: "Test Droplet", type: "video" };
      const mockError = new Error("API error");

      fetchAPI.mockRejectedValueOnce(mockError);

      const result = await getGroupDueDate(mockDroplet, mockGroup);

      expect(console.error).toHaveBeenCalledWith(
        "Error getting due date:",
        mockError,
      );
      expect(result).toEqual({ success: false, error: mockError });
    });
  });

  describe("getGroupDueDates", () => {
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date("2026-11-09T15:30:00Z") });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("should fetch the group's recent and upcoming due dates with default parameters", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockDueDates = [
        {
          id: 201,
          dueDate: "2026-11-10",
          droplet: { id: 101, name: "Droplet 1", slug: "droplet-1" },
        },
        {
          id: 202,
          dueDate: "2026-11-11",
          playlist: { id: 201, name: "Playlist 1", slug: "playlist-1" },
        },
      ];

      fetchAPI.mockResolvedValueOnce(mockDueDates);

      const result = await getGroupDueDates(mockGroup);

      expect(fetchAPI).toHaveBeenCalledTimes(1);
      expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
        urlParams: {
          sort: ["dueDate:asc"],
          filters: {
            $and: [
              { group: { id: { $eq: 1 } } },
              // Two days before today's UTC midnight: a tile still shows
              // "Late!" the day after a due date, in any time zone.
              { dueDate: { $gte: "2026-11-07T00:00:00.000Z" } },
            ],
          },
          populate: {
            droplet: {
              fields: ["id", "name", "slug"],
            },
            playlist: {
              fields: ["id", "name", "slug"],
            },
          },
          fields: ["dueDate"],
          pagination: {
            page: 1,
            pageSize: 1000,
          },
        },
        next: { tags: ["due-dates"], revalidate: 900 },
      });

      expect(result).toEqual(mockDueDates);
    });

    // ODY-626: one row per student per item, so a class passes 250 rows fast.
    it("returns the upcoming dates past the 250th row by reading every page", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const pastRows = Array.from({ length: 1000 }, (_, i) => ({
        id: i + 1,
        dueDate: "2026-11-08T12:00:00.000Z",
        droplet: { id: 101, name: "Week 9", slug: "week-9" },
      }));
      const upcomingRows = Array.from({ length: 300 }, (_, i) => ({
        id: 1001 + i,
        dueDate: "2026-11-20T12:00:00.000Z",
        droplet: { id: 102, name: "Week 11", slug: "week-11" },
      }));
      fetchAPI
        .mockResolvedValueOnce(pastRows)
        .mockResolvedValueOnce(upcomingRows);

      const result = await getGroupDueDates(mockGroup);

      expect(result).toHaveLength(1300);
      expect(result.at(-1)).toEqual(upcomingRows.at(-1));
      expect(fetchAPI).toHaveBeenCalledTimes(2);
      expect(fetchAPI).toHaveBeenNthCalledWith(
        2,
        "/due-dates",
        expect.objectContaining({
          urlParams: expect.objectContaining({
            pagination: { page: 2, pageSize: 1000 },
          }),
        }),
      );
    });

    it("keeps the same cutoff all day, so the cached request is reused", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      fetchAPI.mockResolvedValue([]);

      await getGroupDueDates(mockGroup);
      jest.setSystemTime(new Date("2026-11-09T23:59:00Z"));
      await getGroupDueDates(mockGroup);

      const [first, second] = fetchAPI.mock.calls.map(
        ([, config]) => config.urlParams.filters,
      );
      expect(second).toEqual(first);
    });

    it("should apply custom sorting parameters", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const customSort = ["dueDate:desc"];

      fetchAPI.mockResolvedValueOnce([]);

      await getGroupDueDates(mockGroup, { sort: customSort });

      expect(fetchAPI).toHaveBeenCalledWith(
        "/due-dates",
        expect.objectContaining({
          urlParams: expect.objectContaining({
            sort: customSort,
          }),
        }),
      );
    });

    it("should apply custom field parameters", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const customFields = ["id", "createdAt"];

      fetchAPI.mockResolvedValueOnce([]);

      await getGroupDueDates(mockGroup, { fields: customFields });

      expect(fetchAPI).toHaveBeenCalledWith(
        "/due-dates",
        expect.objectContaining({
          urlParams: expect.objectContaining({
            fields: [...customFields, "dueDate"],
          }),
        }),
      );
    });

    it("should handle empty result sets", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };

      fetchAPI.mockResolvedValueOnce([]);

      const result = await getGroupDueDates(mockGroup);

      expect(result).toEqual([]);
    });

    it("should handle API errors", async () => {
      const mockGroup = { id: 1, groupName: "Test Group" };
      const mockError = new Error("API error");

      fetchAPI.mockRejectedValueOnce(mockError);

      await expect(getGroupDueDates(mockGroup)).rejects.toThrow(mockError);
    });
  });

  describe("getUserDueDates", () => {
    it("should fetch all due dates for a user with default parameters", async () => {
      const userId = 10;
      const mockDueDates = [
        {
          id: 201,
          dueDate: "2023-12-25",
          droplet: { id: 101, name: "Droplet 1", slug: "droplet-1" },
        },
        {
          id: 202,
          dueDate: "2023-12-26",
          playlist: { id: 201, name: "Playlist 1", slug: "playlist-1" },
        },
      ];

      fetchAPI.mockResolvedValueOnce(mockDueDates);

      const result = await getUserDueDates(userId);

      expect(fetchAPI).toHaveBeenCalledWith("/due-dates", {
        urlParams: {
          sort: ["dueDate:asc"],
          filters: {
            $and: [{ authorized_user: { id: { $eq: userId } } }],
          },
          populate: {
            droplet: {
              fields: ["id", "name", "slug"],
            },
            playlist: {
              fields: ["id", "name", "slug"],
            },
          },
          fields: ["dueDate"],
          pagination: {
            page: 1,
            pageSize: 1000,
          },
        },
        next: { tags: ["due-dates"], revalidate: 900 },
      });

      expect(result).toEqual(mockDueDates);
    });

    it("should apply custom sorting parameters", async () => {
      const userId = 10;
      const customSort = ["dueDate:desc"];

      fetchAPI.mockResolvedValueOnce([]);

      await getUserDueDates(userId, { sort: customSort });

      expect(fetchAPI).toHaveBeenCalledWith(
        "/due-dates",
        expect.objectContaining({
          urlParams: expect.objectContaining({
            sort: customSort,
          }),
        }),
      );
    });

    it("reads every page, so a user's newest dates aren't cut off", async () => {
      const userId = 10;
      const page = (from, count, dueDate) =>
        Array.from({ length: count }, (_, i) => ({ id: from + i, dueDate }));
      fetchAPI
        .mockResolvedValueOnce(page(1, 1000, "2024-01-01"))
        .mockResolvedValueOnce(page(1001, 5, "2026-12-01"));

      const result = await getUserDueDates(userId);

      expect(result).toHaveLength(1005);
      expect(result.at(-1).dueDate).toBe("2026-12-01");
      expect(fetchAPI).toHaveBeenCalledTimes(2);
    });

    it("should apply custom field parameters", async () => {
      const userId = 10;
      const customFields = ["id", "createdAt"];

      fetchAPI.mockResolvedValueOnce([]);

      await getUserDueDates(userId, { fields: customFields });

      expect(fetchAPI).toHaveBeenCalledWith(
        "/due-dates",
        expect.objectContaining({
          urlParams: expect.objectContaining({
            fields: [...customFields, "dueDate"],
          }),
        }),
      );
    });

    it("should handle empty result sets", async () => {
      const userId = 10;

      fetchAPI.mockResolvedValueOnce([]);

      const result = await getUserDueDates(userId);

      expect(result).toEqual([]);
    });

    it("should handle invalid user ID", async () => {
      const invalidUserId = null;
      const mockError = new Error("Invalid user ID");

      fetchAPI.mockRejectedValueOnce(mockError);

      await expect(getUserDueDates(invalidUserId)).rejects.toThrow();
    });

    it("should handle API errors", async () => {
      const userId = 10;
      const mockError = new Error("API error");

      fetchAPI.mockRejectedValueOnce(mockError);

      await expect(getUserDueDates(userId)).rejects.toThrow(mockError);
    });
  });
});

describe("deleteGroup", () => {
  it("successfully deletes a group and revalidates tags", async () => {
    // Mock getGroupByID (fetchAPI returns array, .then(groups => groups[0]))
    fetchAPI.mockResolvedValueOnce([
      {
        id: 123,
        groupName: "Test Group",
        members: [{ id: 10 }, { id: 11 }],
      },
    ]);

    // Mock the DELETE fetch call
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: { id: 123 } }),
    });

    const result = await deleteGroup(123);

    expect(result).toEqual({ ok: true, error: null, data: { id: 123 } });
    expect(revalidateTag).toHaveBeenCalledWith("authors");
    expect(revalidateTag).toHaveBeenCalledWith("groups");
  });

  it("treats an empty 204 as success (Strapi v5)", async () => {
    fetchAPI.mockResolvedValueOnce([
      { id: 123, groupName: "Test Group", members: [{ id: 10 }] },
    ]);
    global.fetch.mockResolvedValueOnce(makeEmptyResponse(204));

    const result = await deleteGroup(123);

    expect(result).toEqual({ ok: true, error: null, data: null });
    expect(revalidateTag).toHaveBeenCalledTimes(4);
    for (const tag of [
      CACHE_TAGS.authors,
      CACHE_TAGS.allGroups,
      CACHE_TAGS.allDueDates,
      CACHE_TAGS.allUserDashboards,
    ]) {
      expect(revalidateTag).toHaveBeenCalledWith(tag);
    }
  });

  it("handles group deletion failure", async () => {
    const mockResponse = { ok: false };
    fetchAPI.mockResolvedValueOnce(mockResponse);

    const result = await deleteGroup(123);

    expect(result).toEqual({
      error: "Database Error: Failed to Delete Group.",
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("archiveGroup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getCurrentUser.mockResolvedValue({ email: "test@example.com" });
    getAuthorizedUserByEmail.mockResolvedValue({ id: 5 });
  });

  const mockCreatorFetch = () =>
    fetchAPI.mockResolvedValueOnce({
      id: 10,
      creator: { id: 5 },
      admins: [],
    });

  it("successfully archives a group and revalidates", async () => {
    mockCreatorFetch();
    global.fetch.mockResolvedValueOnce({
      ok: true,
      text: () => Promise.resolve(JSON.stringify({ data: { id: 10 } })),
    });

    const mockGroup = { id: 10, groupName: "Test Group" };
    const result = await archiveGroup(mockGroup, true);

    expect(result).toEqual({ success: true });
    expect(revalidateTag).toHaveBeenCalledWith("groups");

    const [, fetchOptions] = global.fetch.mock.calls[0];
    const body = JSON.parse(fetchOptions.body);
    expect(body).toEqual({ data: { isArchived: true } });
    expect(body.data).not.toHaveProperty("users_archived");
  });

  it("successfully unarchives a group, clears users_archived, and revalidates", async () => {
    mockCreatorFetch();
    global.fetch.mockResolvedValueOnce({
      ok: true,
      text: () => Promise.resolve(JSON.stringify({ data: { id: 10 } })),
    });

    const mockGroup = { id: 10, groupName: "Test Group" };
    const result = await archiveGroup(mockGroup, false);

    expect(result).toEqual({ success: true });
    expect(revalidateTag).toHaveBeenCalledWith("groups");

    const [, fetchOptions] = global.fetch.mock.calls[0];
    const body = JSON.parse(fetchOptions.body);
    expect(body).toEqual({
      data: { isArchived: false, users_archived: { set: [] } },
    });
  });

  it("does not revalidate on failure", async () => {
    mockCreatorFetch();
    global.fetch.mockResolvedValueOnce({
      ok: false,
      text: () => Promise.resolve("Bad Request"),
      status: 400,
    });

    const mockGroup = { id: 10, groupName: "Test Group" };
    const result = await archiveGroup(mockGroup, true);

    expect(result).toEqual({ success: false, error: expect.any(Error) });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("documentId handling (ODY-601)", () => {
  beforeEach(() => {
    useDocPrefixedIds();
  });

  it("updateGroupMembers puts to the group documentId and sends user documentIds", async () => {
    fetchAPI.mockResolvedValueOnce({ id: 1 });

    await updateGroupMembers(1, {
      disconnect: { role: "members", userIds: [5] },
      connect: { role: "admins", userIds: [6, 7] },
    });

    expect(resolveDocumentId).toHaveBeenCalledWith("groups", 1);
    expect(resolveDocumentIds).toHaveBeenCalledWith("authorized-users", [6, 7]);
    expect(fetchAPI).toHaveBeenCalledWith("/groups/doc1", {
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

    await createGroup(5, {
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
    fetchAPI.mockResolvedValueOnce({ id: 1 });

    await updateGroup(1, {
      memberIds: [20],
      droplets: [{ id: 1, documentId: "forgedDroplet" }, { id: 2 }],
      playlists: [{ id: 4, documentId: "forgedPlaylist" }],
      voyages: [{ id: 3, documentId: "forgedVoyage" }],
    });

    expect(fetchAPI.mock.calls[0][0]).toBe("/groups/doc1");
    const body = JSON.parse(fetchAPI.mock.calls[0][1].options.body);
    expect(body.data.members.set).toEqual(["doc20"]);
    expect(body.data.droplets.set).toEqual(["doc1", "doc2"]);
    expect(body.data.playlists.set).toEqual(["doc4"]);
    expect(body.data.voyages.set).toEqual(["doc3"]);
  });

  it("assignDropletDueDate resolves the create body from numeric ids and ignores client documentIds", async () => {
    fetchAPI.mockResolvedValueOnce([]);
    global.fetch.mockResolvedValueOnce({ ok: true });

    const group = {
      id: 1,
      documentId: "groupDoc",
      members: [{ id: 10, documentId: "userDoc" }],
    };
    const result = await assignDropletDueDate("2023-12-31", group, {
      id: 101,
      documentId: "dropletDoc",
    });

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
    fetchAPI.mockResolvedValueOnce([]);
    global.fetch.mockResolvedValueOnce({ ok: true });

    await assignPlaylistDueDate(
      null,
      { id: 1, members: [{ id: 10 }] },
      { id: 201 },
    );

    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.data).toEqual({
      dueDate: null,
      authorized_user: "doc10",
      playlist: "doc201",
      group: "doc1",
    });
  });

  it("assignDropletDueDate updates an existing due date by its documentId without a lookup", async () => {
    fetchAPI.mockResolvedValueOnce([
      { id: 201, documentId: "ddDoc", authorized_user: { id: 10 } },
    ]);
    global.fetch.mockResolvedValueOnce({ ok: true });

    await assignDropletDueDate(
      "2023-12-31",
      { id: 1, members: [{ id: 10 }] },
      { id: 101 },
    );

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
    fetchAPI.mockResolvedValueOnce([]);
    resolveDocumentId.mockRejectedValue(new StrapiEntryNotFoundError("gone"));

    const result = await assignDropletDueDate(
      "2023-12-31",
      { id: 1, members: [{ id: 10 }] },
      { id: 101 },
    );

    expect(result).toEqual({
      success: false,
      error: "Failed to process due dates for some users",
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("archiveGroup ignores a mismatched client documentId and writes to the fetched group", async () => {
    getCurrentUser.mockResolvedValue({ email: "test@example.com" });
    getAuthorizedUserByEmail.mockResolvedValue({ id: 5 });
    fetchAPI.mockResolvedValueOnce({
      id: 10,
      documentId: "fetchedGroupDoc",
      creator: { id: 5 },
      admins: [],
    });
    global.fetch.mockResolvedValueOnce({ ok: true, text: async () => "" });

    const result = await archiveGroup(
      { id: 10, documentId: "someoneElsesGroupDoc", groupName: "G" },
      true,
    );

    expect(result).toEqual({ success: true });
    // The authorization read is addressed by numeric id, never the client's
    // documentId, and the PUT goes to the row that was just authorized.
    expect(fetchAPI.mock.calls[0][0]).toBe("/groups/doc10");
    expect(global.fetch.mock.calls[0][0]).toBe(
      "http://test-api-url/api/groups/fetchedGroupDoc",
    );
    expect(JSON.stringify(global.fetch.mock.calls)).not.toContain(
      "someoneElsesGroupDoc",
    );
  });

  it("deleteGroup deletes by the fetched group's documentId", async () => {
    fetchAPI.mockResolvedValueOnce([{ id: 123, documentId: "groupDoc" }]);
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ data: { id: 123 } }),
    });

    await deleteGroup(123);

    expect(global.fetch.mock.calls[0][0]).toBe(
      "http://test-api-url/api/groups/groupDoc",
    );
  });

  it("deleteGroup returns the 404-style result when the group no longer exists", async () => {
    const {
      StrapiEntryNotFoundError,
    } = require("../../lib/strapi-document-id");
    fetchAPI.mockResolvedValueOnce([]);
    strapiEntryUrl.mockRejectedValueOnce(new StrapiEntryNotFoundError("gone"));

    const result = await deleteGroup(123);

    expect(result).toEqual({
      ok: false,
      error: "Failed to delete group.",
      data: null,
    });
    expect(global.fetch).not.toHaveBeenCalled();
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
