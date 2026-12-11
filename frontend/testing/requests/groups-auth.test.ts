// Who may call each Server Action in lib/requests/groups.ts (ODY-503).
import {
  addGroupMembers,
  archiveGroup,
  assignDropletDueDate,
  assignPlaylistDueDate,
  changeGroupMemberRole,
  createGroup,
  deleteGroup,
  enrollUsers,
  getGroupByID,
  getGroupBySlug,
  getGroupBySlugV2,
  getGroupDueDate,
  getGroupDueDates,
  getManagedGroups,
  getUserDueDates,
  getUserGroups,
  removeGroupMembers,
  updateGroup,
  updateGroupMembers,
} from "@/lib/requests/groups";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { createEnrollmentDirect } from "@/lib/requests/enrollment-server";
import { enrollInPlaylist } from "@/lib/requests/playlist-enrollment-server";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import { mockGlobalFetch, makeFetchResponse } from "@/lib/testing/mock-helpers";
import type { Droplet, Group } from "@/types";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));
jest.mock("@/lib/requests/enrollment-server", () => ({
  createEnrollmentDirect: jest.fn(),
}));
jest.mock("@/lib/requests/playlist-enrollment-server", () => ({
  enrollInPlaylist: jest.fn(),
}));
jest.mock("@/lib/requests/voyage-enrollment-server", () => ({
  enrollInVoyageDirect: jest.fn().mockResolvedValue({ ok: true }),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedRevalidateTag = jest.mocked(revalidateTag);

// Group 1: creator 7, admin 8, manager 9, members 5 and 6.
const STORED_GROUP = {
  id: 1,
  documentId: "doc1",
  creator: { id: 7 },
  admins: [{ id: 8 }],
  managers: [{ id: 9 }],
  members: [{ id: 5 }, { id: 6 }],
  droplets: [{ id: 11 }],
  playlists: [{ id: 21, droplets: [{ id: 12 }] }],
  voyages: [],
} as unknown as Group;

const MANAGER = authFixtures.as({ id: 9 });
const MEMBER = authFixtures.as({ id: 5 });
const STRANGER = authFixtures.as({ id: 99 });
// Manages some other group; group 1's stored people don't include id 30.
const OTHER_GROUP_MANAGER = authFixtures.as({ id: 30 });

let fetchMock: jest.MockedFunction<typeof fetch>;
let existingDueDates: unknown[];

/** Strapi, by path: group 1 for every `/groups` read, empty lists elsewhere. */
function serveGroup() {
  mockedFetchAPI.mockImplementation(async (path: string) => {
    if (path === "/groups") return [STORED_GROUP];
    if (path === "/due-dates") return existingDueDates;
    if (path.startsWith("/groups/")) return STORED_GROUP;
    return [];
  });
  fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
}

/** The `/groups` query the nth Strapi call sent. */
function groupsQuery() {
  const call = mockedFetchAPI.mock.calls.find(([path]) => path === "/groups");
  return JSON.stringify(call?.[1]);
}

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  existingDueDates = [];
  serveGroup();
});

const ok = (result: { ok: boolean }) => expect(result.ok).toBe(true);
const denied = (result: unknown, code: string) =>
  expect(result).toEqual({ ok: false, error: code, data: null });
const deniedSuccess = (result: unknown, code: string) =>
  expect(result).toEqual({ success: false, error: code });

// ─── writes: signed out, non-manager (a plain member), manager ──────────────

const connect = { role: "members" as const, userIds: [4] };
const ownerWrites: Array<[string, () => Promise<{ ok: boolean }>]> = [
  ["updateGroupMembers", () => updateGroupMembers(1, { connect })],
  ["addGroupMembers", () => addGroupMembers(1, [4])],
  ["removeGroupMembers", () => removeGroupMembers(1, [5])],
  [
    "changeGroupMemberRole",
    () => changeGroupMemberRole(1, 5, "members", "managers"),
  ],
  ["updateGroup", () => updateGroup(1, { groupName: "New name" })],
  ["deleteGroup", () => deleteGroup(1)],
];

for (const [name, invoke] of ownerWrites) {
  describeServerActionAuth(name, {
    requireRole: mockedRequireRole,
    invoke,
    mutations: () => [fetchMock, mockedRevalidateTag],
    denial: { kind: "owner", nonOwner: MEMBER, arrange: serveGroup },
    authorized: { as: MANAGER, arrange: serveGroup, expect: ok },
    expectDenied: denied,
  });
}

describeServerActionAuth("createGroup", {
  requireRole: mockedRequireRole,
  invoke: () => createGroup({ groupName: "Algorithms" }),
  mutations: () => [mockedRevalidateTag],
  denial: {
    kind: "role",
    roles: [AuthorizedUserRoleTitle.Faculty, AuthorizedUserRoleTitle.SysAdmin],
  },
  authorized: {
    as: authFixtures.as({ id: 7, roles: [AuthorizedUserRoleTitle.Faculty] }),
    expect: ok,
  },
  expectDenied: denied,
});

describeServerActionAuth("enrollUsers", {
  requireRole: mockedRequireRole,
  invoke: () => enrollUsers(1),
  mutations: () => [jest.mocked(createEnrollmentDirect)],
  denial: { kind: "owner", nonOwner: MEMBER, arrange: serveGroup },
  authorized: { as: MANAGER, arrange: serveGroup, expect: ok },
  expectDenied: denied,
});

for (const [name, invoke] of [
  ["assignDropletDueDate", () => assignDropletDueDate("2030-01-01", 1, 11)],
  ["assignPlaylistDueDate", () => assignPlaylistDueDate("2030-01-01", 1, 21)],
] as const) {
  describeServerActionAuth(name, {
    requireRole: mockedRequireRole,
    invoke,
    mutations: () => [fetchMock, mockedRevalidateTag],
    denial: { kind: "owner", nonOwner: MEMBER, arrange: serveGroup },
    authorized: {
      as: MANAGER,
      arrange: serveGroup,
      expect: (result) => expect(result).toEqual({ success: true }),
    },
    expectDenied: deniedSuccess,
  });
}

describeServerActionAuth("archiveGroup", {
  requireRole: mockedRequireRole,
  invoke: () => archiveGroup(STORED_GROUP, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "owner", nonOwner: MEMBER, arrange: serveGroup },
  authorized: {
    as: MANAGER,
    arrange: serveGroup,
    expect: (result) => expect(result).toEqual({ success: true }),
  },
  expectDenied: deniedSuccess,
});

describe("group writes: more rules", () => {
  it("lets a System Admin change a group they aren't in", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    ok(await deleteGroup(1));
  });

  it("refuses everything for a group that doesn't exist", async () => {
    mockedRequireRole.mockResolvedValue(MANAGER);
    mockedFetchAPI.mockResolvedValue([]);
    denied(await updateGroup(404, { groupName: "x" }), "forbidden");
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["a stranger", STRANGER],
    ["a manager of another group", OTHER_GROUP_MANAGER],
  ])(
    "updateGroupMembers refuses %s: no PUT, no revalidation",
    async (_n, caller) => {
      mockedRequireRole.mockResolvedValue(caller);
      denied(await updateGroupMembers(1, { connect }), "forbidden");
      expect(mockedFetchAPI).not.toHaveBeenCalledWith(
        "/groups/doc1",
        expect.anything(),
      );
      expect(mockedRevalidateTag).not.toHaveBeenCalled();
    },
  );

  it("refuses a member role that isn't one of the three people fields", async () => {
    mockedRequireRole.mockResolvedValue(MANAGER);
    const result = await updateGroupMembers(1, {
      connect: { role: "creator" as never, userIds: [4] },
    });
    expect(result.ok).toBe(false);
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("writes to the group it loaded, not a client documentId", async () => {
    mockedRequireRole.mockResolvedValue(MANAGER);
    await updateGroup(1, { groupName: "New name" });
    const put = mockedFetchAPI.mock.calls.find(([p]) => p !== "/groups");
    expect(put?.[0]).toBe("/groups/doc1");
  });

  it("makes the signed-in user the creator, whatever the client sends", async () => {
    mockedRequireRole.mockResolvedValue(
      authFixtures.as({ id: 7, roles: [AuthorizedUserRoleTitle.Faculty] }),
    );
    await createGroup({ groupName: "Algorithms", creator: 99 } as never);
    const post = mockedFetchAPI.mock.calls[0][1] as {
      options: { body: string };
    };
    expect(JSON.parse(post.options.body).data.creator).toBe("doc7");
  });

  it("enrolls the stored members in the stored droplets and playlists", async () => {
    mockedRequireRole.mockResolvedValue(MANAGER);
    await enrollUsers(1);
    const pairs = jest.mocked(createEnrollmentDirect).mock.calls;
    expect(pairs).toEqual(
      expect.arrayContaining([
        [5, 11],
        [5, 12],
        [6, 11],
        [6, 12],
      ]),
    );
    expect(jest.mocked(enrollInPlaylist)).toHaveBeenCalledWith(21, 5);
  });

  it("sets one due date per stored member, and updates one that exists", async () => {
    mockedRequireRole.mockResolvedValue(MANAGER);
    existingDueDates = [
      { id: 50, documentId: "dd50", authorized_user: { id: 5 } },
    ];
    await assignDropletDueDate("2030-01-01", 1, 11);
    const methods = fetchMock.mock.calls.map(([, init]) => init?.method);
    expect(methods.sort()).toEqual(["POST", "PUT"]);
  });
});

// ─── reads ───────────────────────────────────────────────────────────────────

describe("group reads", () => {
  it.each([
    ["getGroupBySlugV2", () => getGroupBySlugV2("g")],
    ["getGroupByID", () => getGroupByID(1)],
    ["getGroupBySlug", () => getGroupBySlug("g")],
  ])("%s returns the group to its people only", async (_name, read) => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 6 }));
    // A member reads the group, except where only managers may (getGroupBySlug).
    const asMember = await read();
    mockedRequireRole.mockResolvedValue(STRANGER);
    expect(await read()).toBeNull();
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    expect(await read()).toBeNull();
    mockedRequireRole.mockResolvedValue(MANAGER);
    expect(await read()).not.toBeNull();
    expect(asMember === null).toBe(_name === "getGroupBySlug");
  });

  it("getGroupDueDates and getGroupDueDate refuse a stranger", async () => {
    mockedRequireRole.mockResolvedValue(STRANGER);
    expect(await getGroupDueDates(1)).toEqual([]);
    deniedSuccess(await getGroupDueDate({ id: 11 } as Droplet, 1), "forbidden");
    expect(mockedFetchAPI).not.toHaveBeenCalledWith(
      "/due-dates",
      expect.anything(),
    );
  });

  it("getGroupDueDates and getGroupDueDate refuse a signed-out caller", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    expect(await getGroupDueDates(1)).toEqual([]);
    deniedSuccess(
      await getGroupDueDate({ id: 11 } as Droplet, 1),
      "unauthenticated",
    );
    expect(mockedFetchAPI).not.toHaveBeenCalled();
  });

  it("getGroupDueDate reads a member's group", async () => {
    mockedRequireRole.mockResolvedValue(MEMBER);
    existingDueDates = [{ id: 50, dueDate: "2030-01-01" }];
    expect(await getGroupDueDate({ id: 11 } as Droplet, 1)).toEqual({
      id: 50,
      dueDate: "2030-01-01",
    });
  });

  it("getGroupDueDates reads a member's group", async () => {
    mockedRequireRole.mockResolvedValue(MEMBER);
    await getGroupDueDates(1);
    expect(mockedFetchAPI).toHaveBeenCalledWith(
      "/due-dates",
      expect.anything(),
    );
  });

  it.each([
    ["getManagedGroups", () => getManagedGroups()],
    ["getUserGroups", () => getUserGroups()],
    ["getUserDueDates", () => getUserDueDates()],
  ])(
    "%s uses the session user and is empty when signed out",
    async (_n, read) => {
      mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
      expect(await read()).toEqual([]);
      expect(mockedFetchAPI).not.toHaveBeenCalled();

      mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 42 }));
      mockedFetchAPI.mockResolvedValue([]);
      await read();
      expect(JSON.stringify(mockedFetchAPI.mock.calls[0][1])).toContain(
        '"$eq":42',
      );
    },
  );

  it("getGroupBySlugV2 sends a fixed query", async () => {
    mockedRequireRole.mockResolvedValue(MANAGER);
    await getGroupBySlugV2("g");
    expect(groupsQuery()).toContain('"slug":{"$eq":"g"}');
    expect(getGroupBySlugV2.length).toBe(1);
  });
});
