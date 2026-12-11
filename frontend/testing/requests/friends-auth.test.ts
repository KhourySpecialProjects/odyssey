// ODY-506: friend and block actions act only for the signed-in user.
import {
  acceptFriendRequest,
  BlockUser,
  cancelFriendRequest,
  fetchFriends,
  fetchSuggestionsById,
  getSentRequestIds,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
  unblockUser,
} from "@/lib/requests/friends";
import { requireRole } from "@/lib/auth/require-role";
import { canViewProfile } from "@/lib/auth/profile-access";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import { makeFetchResponse, mockGlobalFetch } from "@/lib/testing/mock-helpers";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/auth/profile-access", () => ({ canViewProfile: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedCanView = jest.mocked(canViewProfile);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedRevalidateTag = jest.mocked(revalidateTag);

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  fetchMock.mockResolvedValue(makeFetchResponse({ data: [{ id: 1 }] }));
  mockedFetchAPI.mockResolvedValue([{ id: 7 }]);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

const ME = 7;
const OTHER = 99;
const denied = (code: string) => ({ success: false, error: code });
const expectDenied = (result: unknown, code: "unauthenticated" | "forbidden") =>
  expect(result).toEqual(denied(code));

// Each write: acting for yourself works; acting for another user is forbidden.
const writes: [string, (userId: number) => Promise<unknown>][] = [
  ["acceptFriendRequest", (id) => acceptFriendRequest(id, 3)],
  [
    "sendFriendRequest",
    (id) => sendFriendRequest({ id } as never, { id: 3 } as never),
  ],
  ["rejectFriendRequest", (id) => rejectFriendRequest(id, 3)],
  ["cancelFriendRequest", (id) => cancelFriendRequest(id, 3)],
  ["unblockUser", (id) => unblockUser(id, 3)],
  ["BlockUser", (id) => BlockUser(id, 3)],
  ["removeFriend", (id) => removeFriend(id, 3)],
];

for (const [name, run] of writes) {
  describeServerActionAuth(name, {
    requireRole: mockedRequireRole,
    invoke: () => run(OTHER),
    mutations: () => [fetchMock, mockedRevalidateTag],
    denial: { kind: "owner", nonOwner: authFixtures.as({ id: ME }) },
    authorized: {
      as: authFixtures.as({ id: OTHER }),
      expect: (result) =>
        expect(result).toEqual(expect.objectContaining({ success: true })),
    },
    expectDenied,
  });
}

describe("acting for another user", () => {
  it("unblockUser: user 99 cannot unblock on user 7's behalf", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));

    expectDenied(await unblockUser(ME, 3), "forbidden");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it("a System Admin cannot edit someone else's block list either", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));

    expectDenied(await BlockUser(ME, 3), "forbidden");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepting needs a request that was sent to the caller", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: ME }));
    mockedFetchAPI.mockResolvedValue([]);

    expectDenied(await acceptFriendRequest(ME, 3), "forbidden");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("you cannot friend or block yourself", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: ME }));

    expectDenied(
      await sendFriendRequest({ id: ME } as never, { id: ME } as never),
      "forbidden",
    );
    expectDenied(await BlockUser(ME, ME), "forbidden");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sendFriendRequest cannot send as another user", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: ME }));

    expectDenied(
      await sendFriendRequest({ id: OTHER } as never, { id: 3 } as never),
      "forbidden",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("friend reads", () => {
  it.each([
    ["getSentRequestIds", () => getSentRequestIds({ id: ME })],
    ["fetchSuggestionsById", () => fetchSuggestionsById(ME)],
  ])(
    "%s returns nothing when signed out or for another user",
    async (_n, run) => {
      mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
      expect(await run()).toEqual([]);
      mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));
      expect(await run()).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("fetchFriends returns nothing when signed out or when the profile is not viewable", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    expect(await fetchFriends({ id: ME })).toEqual([]);

    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));
    mockedCanView.mockResolvedValue(null);
    expect(await fetchFriends({ id: ME })).toEqual([]);
    expect(mockedCanView).toHaveBeenCalledWith(expect.anything(), ME);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetchFriends uses the blocked lists from Strapi, not the caller's", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: ME }));
    mockedCanView.mockResolvedValue({
      id: ME,
      blocked: [{ id: 3 }],
      was_blocked: [],
    });
    fetchMock.mockResolvedValue(
      makeFetchResponse({
        data: [
          {
            id: 1,
            attributes: {
              authorized_users: {
                data: [
                  { id: ME, attributes: { blocked: [], was_blocked: [] } },
                  { id: 3, attributes: { blocked: [], was_blocked: [] } },
                  { id: 4, attributes: { blocked: [], was_blocked: [] } },
                ],
              },
            },
          },
        ],
      }),
    );

    const friends = await fetchFriends({ id: ME, blocked: [] } as never);

    expect(friends.map((f) => f.id)).toEqual([4]);
  });
});
