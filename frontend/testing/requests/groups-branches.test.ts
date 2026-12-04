/**
 * Failure and paging branches of lib/requests/groups.ts. Who may call each
 * action is in groups-auth.test.ts; here the caller is a System Admin.
 */
import {
  enrollUsers,
  assignDropletDueDate,
  deleteGroup,
  archiveGroup,
} from "@/lib/requests/groups";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { createEnrollmentDirect } from "@/lib/requests/enrollment";
import { enrollInPlaylist } from "@/lib/requests/playlist-enrollment";
import { authFixtures } from "@/testing/helpers/server-action-auth";
import { mockGlobalFetch, makeFetchResponse } from "@/lib/testing/mock-helpers";
import type { Group } from "@/types";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
<<<<<<< HEAD

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
  getAuthorizedUsersByEmails: jest.fn(),
  createAuthorizedUser: jest.fn(),
}));

jest.mock("@/lib/requests/authorized-user-roles", () => ({
  getAuthorizedUserRoleIdByTitle: jest.fn(),
}));

=======
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));
>>>>>>> origin/develop
jest.mock("@/lib/requests/enrollment", () => ({
  createEnrollmentDirect: jest.fn(),
}));
jest.mock("@/lib/requests/playlist-enrollment", () => ({
  enrollInPlaylist: jest.fn(),
}));

const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedEnroll = jest.mocked(createEnrollmentDirect);
let fetchMock: jest.MockedFunction<typeof fetch>;

/** The group every action loads first, with members 1 and 2. */
const group = (extra: object = {}) =>
  ({
    id: 1,
    documentId: "doc1",
    creator: { id: 7 },
    members: [{ id: 1 }, { id: 2 }],
    ...extra,
  }) as unknown as Group;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.mocked(requireRole).mockResolvedValue(authFixtures.admin(1));
});

describe("enrollUsers", () => {
  it("reads every page of existing enrollments and skips those pairs", async () => {
    const page = Array.from({ length: 250 }, () => ({
      authorizedUser: { id: 1 },
      droplet: { id: 10 },
    }));
    mockedFetchAPI
      .mockResolvedValueOnce([group({ droplets: [{ id: 10 }] })])
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce([
        { authorizedUser: { id: 2 }, droplet: { id: 10 } },
      ]);

    await enrollUsers(1);

    expect(mockedFetchAPI).toHaveBeenCalledTimes(3);
    expect(mockedEnroll).not.toHaveBeenCalled();
  });

  it("keeps enrolling after one enrollment fails", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce([group({ droplets: [{ id: 10 }] })])
      .mockResolvedValueOnce([]);
    mockedEnroll.mockRejectedValueOnce(new Error("boom"));

    const result = await enrollUsers(1);

    expect(result.ok).toBe(true);
    expect(mockedEnroll).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an empty member list", { members: [] }],
    ["no member list at all", { members: undefined }],
  ])("does nothing for a group with %s", async (_n, extra) => {
    mockedFetchAPI.mockResolvedValueOnce([
      group({ ...extra, droplets: [{ id: 10 }], playlists: [{ id: 21 }] }),
    ]);
    expect(await enrollUsers(1)).toEqual({ ok: true, error: null, data: null });
    expect(mockedEnroll).not.toHaveBeenCalled();
    expect(jest.mocked(enrollInPlaylist)).not.toHaveBeenCalled();
  });

  it.each([
    ["authorizedUser.id", { droplet: { id: 10 } }],
    ["droplet.id", { authorizedUser: { id: 1 } }],
  ])("ignores an existing enrollment without %s", async (_n, entry) => {
    mockedFetchAPI
      .mockResolvedValueOnce([group({ droplets: [{ id: 10 }] })])
      .mockResolvedValueOnce([entry]);
    await enrollUsers(1);
    expect(mockedEnroll).toHaveBeenCalledTimes(2);
  });

  it("keeps going when a playlist enrollment fails, for a playlist with no droplets", async () => {
    mockedFetchAPI.mockResolvedValueOnce([group({ playlists: [{ id: 21 }] })]);
    jest.mocked(enrollInPlaylist).mockRejectedValueOnce(new Error("boom"));
    expect((await enrollUsers(1)).ok).toBe(true);
    expect(jest.mocked(enrollInPlaylist)).toHaveBeenCalledTimes(2);
    expect(mockedEnroll).not.toHaveBeenCalled();
  });
});

describe("assignDropletDueDate", () => {
  it("reports a failed update and still revalidates when another member's worked", async () => {
    mockedFetchAPI
      .mockResolvedValueOnce([group()])
      .mockResolvedValueOnce([
        { id: 5, documentId: "dd5", authorized_user: { id: 1 } },
      ]);
    fetchMock
      .mockResolvedValueOnce(makeFetchResponse({}, 500)) // member 1: PUT fails
      .mockResolvedValueOnce(makeFetchResponse({})); // member 2: POST works

    const result = await assignDropletDueDate("2030-01-01", 1, 10);

    expect(result).toEqual({
      success: false,
      error: "Failed to process due dates for some users",
    });
    expect(revalidateTag).toHaveBeenCalledWith("due-dates");
  });

  it("refuses a group with no members", async () => {
    mockedFetchAPI.mockResolvedValueOnce([group({ members: [] })]);
    expect(await assignDropletDueDate(null, 1, 10)).toEqual({
      success: false,
      error: "No members found in the group",
    });
  });
});

describe("deleteGroup and archiveGroup", () => {
  it("deleteGroup reports a Strapi failure and invalidates nothing", async () => {
    mockedFetchAPI.mockResolvedValueOnce([group()]);
    fetchMock.mockResolvedValueOnce(makeFetchResponse({}, 500));

    expect(await deleteGroup(1)).toEqual({
      ok: false,
      error: "Failed to delete group.",
      data: null,
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("archiveGroup reports a Strapi failure and invalidates nothing", async () => {
    mockedFetchAPI.mockResolvedValueOnce([group()]);
    fetchMock.mockResolvedValueOnce(makeFetchResponse({}, 500));

<<<<<<< HEAD
describe("groups-branches — archiveGroup: response not ok (line 1079)", () => {
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockGlobalFetch();
  });

  it("returns failure when PUT archive response is not ok", async () => {
    const { getCurrentUser } = jest.requireMock("@/lib/auth/session");
    const { getAuthorizedUserByEmail } = jest.requireMock(
      "@/lib/requests/authorized-user-server",
    );

    getCurrentUser.mockResolvedValue({ email: "user@test.com" });
    getAuthorizedUserByEmail.mockResolvedValue({ id: 1 });

    const group = makeGroup({ id: 5 });

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ error: "forbidden" }),
      text: async () => "forbidden",
      headers: new Headers(),
    } as Response);

    const result = await archiveGroup(group, true);

    expect(result.success).toBe(false);
    expect(result).toHaveProperty("error");
=======
    expect(await archiveGroup(group(), true)).toMatchObject({ success: false });
>>>>>>> origin/develop
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
