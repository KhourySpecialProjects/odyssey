/**
 * Branch-coverage tests for lib/requests/voyage-enrollment.ts
 *
 * Targets uncovered branches:
 *   166   responseData.error?.message || "Failed to enroll in voyage" — message absent
 *   326   markVoyageNodeComplete — authorizedUser not found (getCachedUser returns null)
 *   410   completionData.error?.message || "Failed to mark node as complete" — message absent
 *   581   checkPlaylistVoyageNode — voyageNodes.length === 0 → early return
 *   595   dropletIds ?? [] — playlistDroplets[0].droplets is undefined
 *   599   dropletIds.length === 0 → early return
 *   624   node.voyage?.id is falsy → continue (skip node)
 */

import {
  enrollInVoyage,
  markVoyageNodeComplete,
} from "@/lib/requests/voyage-enrollment";
import { checkAndCompleteVoyageNode } from "@/lib/requests/voyage-enrollment-server";
import { getCurrentUser } from "@/lib/auth/session";
import { getCachedUser } from "@/lib/requests/cached";
import { requireRole } from "@/lib/auth/require-role";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import {
  getMockedFetchAPI,
  mockGlobalFetch,
  makeAuthorizedUser,
} from "@/lib/testing/mock-helpers";

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

jest.mock("@/lib/utils", () => ({
  fetchAPI: jest.fn(),
  flattenAttributes: jest.fn((data: unknown) => data),
}));

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/lib/requests/cached", () => ({
  getCachedUser: jest.fn(),
}));

jest.mock("@/lib/auth/require-role", () => ({
  requireRole: jest.fn(),
}));

jest.mock("@/lib/voyage-progress", () => ({
  computeCompletionPercentage: jest.fn(() => 50),
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const mockedFetchAPI = getMockedFetchAPI();
const mockedGetCurrentUser = jest.mocked(getCurrentUser);
const mockedGetCachedUser = jest.mocked(getCachedUser);
const mockedRequireRole = jest.mocked(requireRole);

function makeAuthGate(userId = 1, roles: AuthorizedUserRoleTitle[] = []) {
  return {
    ok: true as const,
    user: { id: userId, email: "user@test.com", roles, isActive: true },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Line 166 — responseData.error?.message || "Failed to enroll in voyage"
// when the POST response has error: {} (no message key)
// ---------------------------------------------------------------------------

describe("voyage-enrollment-branches — enroll error fallback message (line 166)", () => {
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockGlobalFetch();
  });

  it("uses fallback message when error object has no message property", async () => {
    mockedRequireRole.mockResolvedValue(makeAuthGate(1, []));
    mockedGetCachedUser.mockResolvedValue(makeAuthorizedUser({ id: 1 }));

    // Voyage is published
    mockedFetchAPI.mockResolvedValueOnce({ id: 5, status: "published" });
    // No existing enrollment
    mockedFetchAPI.mockResolvedValueOnce([]);

    // POST enrollment: ok=false with error having no message
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: {} }),
      text: async () => "{}",
      headers: new Headers(),
    } as Response);

    const result = await enrollInVoyage(5);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Failed to enroll in voyage");
  });

  it("uses fallback message when responseData has no error field", async () => {
    mockedRequireRole.mockResolvedValue(makeAuthGate(1, []));
    mockedGetCachedUser.mockResolvedValue(makeAuthorizedUser({ id: 1 }));

    mockedFetchAPI.mockResolvedValueOnce({ id: 5, status: "published" });
    mockedFetchAPI.mockResolvedValueOnce([]);

    // POST enrollment: ok=false with no error field
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({}),
      text: async () => "{}",
      headers: new Headers(),
    } as Response);

    const result = await enrollInVoyage(5);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Failed to enroll in voyage");
  });
});

// ---------------------------------------------------------------------------
// Line 326 — markVoyageNodeComplete — getCachedUser returns null
// (authorizedUser not found)
// ---------------------------------------------------------------------------

describe("voyage-enrollment-branches — markVoyageNodeComplete authorized user not found (line 326)", () => {
  beforeEach(() => {
    mockGlobalFetch();
  });

  it("returns error when getCachedUser returns null", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      email: "user@test.com",
      roles: [],
      isActive: true,
    });
    mockedGetCachedUser.mockResolvedValue(
      null as unknown as Awaited<ReturnType<typeof getCachedUser>>,
    );

    const result = await markVoyageNodeComplete(1, 2);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Authorized user not found");
  });

  it("returns error when getCachedUser returns object without id", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      email: "user@test.com",
      roles: [],
      isActive: true,
    });
    mockedGetCachedUser.mockResolvedValue(makeAuthorizedUser({ id: 0 }));

    const result = await markVoyageNodeComplete(1, 2);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Authorized user not found");
  });
});

// ---------------------------------------------------------------------------
// Line 410 — completionData.error?.message || "Failed to mark node as complete"
// when POST voyage-node-completions returns error with no message
// ---------------------------------------------------------------------------

describe("voyage-enrollment-branches — completion error fallback message (line 410)", () => {
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockGlobalFetch();
  });

  it("uses fallback message when completion error has no message", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      email: "user@test.com",
      roles: [],
      isActive: true,
    });
    mockedGetCachedUser.mockResolvedValue(makeAuthorizedUser({ id: 1 }));

    // enrollmentCheck — finds enrollment
    mockedFetchAPI.mockResolvedValueOnce([{ id: 10 }]);
    // existing completion check — none found
    mockedFetchAPI.mockResolvedValueOnce([]);

    // POST voyage-node-completions: error without message
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: {} }),
      text: async () => "{}",
      headers: new Headers(),
    } as Response);

    const result = await markVoyageNodeComplete(1, 10);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Failed to mark node as complete");
  });

  it("uses fallback message when completionData has no error field at all", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      email: "user@test.com",
      roles: [],
      isActive: true,
    });
    mockedGetCachedUser.mockResolvedValue(makeAuthorizedUser({ id: 1 }));

    mockedFetchAPI.mockResolvedValueOnce([{ id: 10 }]);
    mockedFetchAPI.mockResolvedValueOnce([]);

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({}),
      text: async () => "{}",
      headers: new Headers(),
    } as Response);

    const result = await markVoyageNodeComplete(1, 10);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Failed to mark node as complete");
  });
});

// ---------------------------------------------------------------------------
// Line 581 — checkPlaylistVoyageNode: voyageNodes.length === 0 → early return
// ---------------------------------------------------------------------------

describe("voyage-enrollment-branches — checkAndCompleteVoyageNode: no voyage nodes (line 581)", () => {
  it("returns early when no voyage nodes reference the playlist", async () => {
    // playlists containing droplet 5
    mockedFetchAPI.mockResolvedValueOnce([{ id: 99 }]);
    // voyage nodes for playlist 99 → empty (checkPlaylistVoyageNode early return)
    mockedFetchAPI.mockResolvedValueOnce([]);
    // checkDropletVoyageNode: no voyage nodes directly reference this droplet
    mockedFetchAPI.mockResolvedValueOnce([]);

    // Should resolve without error and without making further calls
    await expect(checkAndCompleteVoyageNode(5, 1)).resolves.toBeUndefined();

    // 3 fetchAPI calls: playlists + playlist voyage-nodes + droplet voyage-nodes
    expect(mockedFetchAPI).toHaveBeenCalledTimes(3);
  });
});

// ---------------------------------------------------------------------------
// Lines 595 + 599 — dropletIds ?? [] and dropletIds.length === 0 early return
// ---------------------------------------------------------------------------

describe("voyage-enrollment-branches — checkAndCompleteVoyageNode: no droplets in playlist (lines 595, 599)", () => {
  it("returns early when playlist has no droplets (dropletIds ?? [] = [])", async () => {
    // playlists containing droplet 7
    mockedFetchAPI.mockResolvedValueOnce([{ id: 88 }]);
    // voyage nodes for playlist 88 — has a node
    mockedFetchAPI.mockResolvedValueOnce([{ id: 200, voyage: { id: 10 } }]);
    // playlistDroplets: playlist exists but no droplets field → ?? []
    mockedFetchAPI.mockResolvedValueOnce([{ id: 88 }]); // no droplets property
    // checkDropletVoyageNode: no voyage nodes directly reference this droplet
    mockedFetchAPI.mockResolvedValueOnce([]);

    await expect(checkAndCompleteVoyageNode(7, 1)).resolves.toBeUndefined();

    // 4 calls: playlists, playlist voyage-nodes, playlist droplets, droplet voyage-nodes
    expect(mockedFetchAPI).toHaveBeenCalledTimes(4);
  });

  it("returns early when playlist droplets array is empty", async () => {
    mockedFetchAPI.mockResolvedValueOnce([{ id: 88 }]);
    mockedFetchAPI.mockResolvedValueOnce([{ id: 200, voyage: { id: 10 } }]);
    // playlistDroplets[0].droplets is an empty array
    mockedFetchAPI.mockResolvedValueOnce([{ id: 88, droplets: [] }]);
    // checkDropletVoyageNode: no voyage nodes directly reference this droplet
    mockedFetchAPI.mockResolvedValueOnce([]);

    await expect(checkAndCompleteVoyageNode(7, 1)).resolves.toBeUndefined();

    // 4 calls: playlists, playlist voyage-nodes, playlist droplets, droplet voyage-nodes
    expect(mockedFetchAPI).toHaveBeenCalledTimes(4);
  });
});

// ---------------------------------------------------------------------------
// Line 624 — node.voyage?.id is falsy → continue (skip to next node)
// ---------------------------------------------------------------------------

describe("voyage-enrollment-branches — checkAndCompleteVoyageNode: node with no voyage id (line 624)", () => {
  it("skips nodes where voyage.id is undefined and continues to next", async () => {
    // playlists containing droplet 3
    mockedFetchAPI.mockResolvedValueOnce([{ id: 50 }]);
    // voyage nodes — first node has no voyage.id, second has valid voyage.id
    mockedFetchAPI.mockResolvedValueOnce([
      { id: 300 }, // no voyage field → voyage?.id is undefined → continue
      { id: 301, voyage: { id: 20 } },
    ]);
    // playlistDroplets: has 1 droplet
    mockedFetchAPI.mockResolvedValueOnce([{ id: 50, droplets: [{ id: 3 }] }]);
    // completedEnrollments: all droplets complete (1 of 1)
    mockedFetchAPI.mockResolvedValueOnce([{ id: 900, droplet: { id: 3 } }]);
    // voyage-enrollments for node 301's voyage
    mockedFetchAPI.mockResolvedValueOnce([{ id: 1000 }]);
    // existing completions for node 301
    mockedFetchAPI.mockResolvedValueOnce([{ id: 2000 }]); // already complete → skip markVoyageNodeComplete
    // checkDropletVoyageNode: no voyage nodes directly reference this droplet
    mockedFetchAPI.mockResolvedValueOnce([]);

    await expect(checkAndCompleteVoyageNode(3, 1)).resolves.toBeUndefined();

    // 7 calls: playlists, playlist voyage-nodes, playlist droplets,
    // completed-enrollments, voyage-enrollments, existing-completions, droplet voyage-nodes
    expect(mockedFetchAPI).toHaveBeenCalledTimes(7);
  });

  it("skips node where voyage is undefined entirely", async () => {
    mockedFetchAPI.mockResolvedValueOnce([{ id: 55 }]);
    // Single node with no voyage property at all
    mockedFetchAPI.mockResolvedValueOnce([
      { id: 400 }, // voyage undefined → continue
    ]);
    mockedFetchAPI.mockResolvedValueOnce([{ id: 55, droplets: [{ id: 10 }] }]);
    // completedEnrollments
    mockedFetchAPI.mockResolvedValueOnce([{ id: 901, droplet: { id: 10 } }]);
    // checkDropletVoyageNode: no voyage nodes directly reference this droplet
    mockedFetchAPI.mockResolvedValueOnce([]);

    await expect(checkAndCompleteVoyageNode(10, 2)).resolves.toBeUndefined();

    // 5 calls: playlists, voyage-nodes, playlist-droplets, completed-enrollments,
    // droplet voyage-nodes (single node skipped due to no voyage.id)
    expect(mockedFetchAPI).toHaveBeenCalledTimes(5);
  });
});

describe("checkAndCompleteVoyageNode: a playlist node needs each of its droplets finished", () => {
  it.each([
    ["two rows for one of its two droplets", [3, 3], false],
    ["both droplets, one of them twice", [3, 4, 3], true],
  ])(
    "with completed enrollments for %s, it goes on to record the node: %s",
    async (_, finishedDroplets, records) => {
      mockedFetchAPI
        .mockResolvedValueOnce([{ id: 50 }]) // playlists with droplet 3
        .mockResolvedValueOnce([{ id: 301, voyage: { id: 20 } }]) // their nodes
        .mockResolvedValueOnce([{ id: 50, droplets: [{ id: 3 }, { id: 4 }] }])
        .mockResolvedValueOnce(
          finishedDroplets.map((id, i) => ({ id: 900 + i, droplet: { id } })),
        );
      if (records) {
        mockedFetchAPI
          .mockResolvedValueOnce([{ id: 1000 }]) // the voyage enrollment
          .mockResolvedValueOnce([{ id: 2000 }]); // node already recorded
      }
      mockedFetchAPI.mockResolvedValueOnce([]); // no node is the droplet itself

      await checkAndCompleteVoyageNode(3, 1);

      const paths = mockedFetchAPI.mock.calls.map(([path]) => path);
      expect(paths.includes("/voyage-enrollments")).toBe(records);
    },
  );
});
