// ODY-506: announcements are written only by the signed-in user, for records
// they own, and system announcements never come from the browser.
import {
  createDropletAnnouncement,
  createFriendAnnouncement,
  createGroupAnnouncement,
  createPlaylistAnnouncement,
  createWelcomeAnnouncements,
  fetchUserAnnouncements,
} from "@/lib/requests/feed";
import { createSystemAnnouncement } from "@/lib/system-announcement";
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
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedRevalidateTag = jest.mocked(revalidateTag);

const OWNER = 7;
const OTHER = 99;
let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
  jest.spyOn(console, "error").mockImplementation(() => {});
});

const expectDenied = (result: unknown, code: "unauthenticated" | "forbidden") =>
  expect(result).toEqual({ success: false, error: code });
const posted = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === "POST")
    .map(([, init]) => JSON.parse(String(init?.body)).data);

// A record owned by user 7, answered for any collection.
const ownedRecord = (): void => {
  mockedFetchAPI.mockResolvedValue([
    {
      id: 1,
      name: "Real name",
      groupName: "Real name",
      authorized_users: [{ id: OWNER }],
      creator: { id: OWNER },
      admins: [],
      managers: [],
    },
  ] as never);
};

const updateActions: [string, (id: number) => Promise<unknown>][] = [
  ["createPlaylistAnnouncement", createPlaylistAnnouncement],
  ["createGroupAnnouncement", createGroupAnnouncement],
  ["createDropletAnnouncement", createDropletAnnouncement],
];

for (const [name, run] of updateActions) {
  describeServerActionAuth(name, {
    requireRole: mockedRequireRole,
    invoke: () => run(1),
    mutations: () => [fetchMock, mockedRevalidateTag],
    denial: {
      kind: "owner",
      nonOwner: authFixtures.as({ id: OTHER }),
      arrange: ownedRecord,
    },
    authorized: {
      as: authFixtures.as({ id: OWNER }),
      arrange: ownedRecord,
      expect: (result) => expect(result).toEqual({ success: true }),
    },
    expectDenied,
  });
}

describe("announcement text comes from Strapi", () => {
  it("posts the stored name, not text from the browser", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OWNER }));
    ownedRecord();

    await createPlaylistAnnouncement(1);

    expect(posted()[0].content).toBe(
      "Real name has been updated. Click to view this playlist!",
    );
  });

  it("a System Admin may announce any record; a stranger may not", async () => {
    ownedRecord();
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    expect(await createGroupAnnouncement(1)).toEqual({ success: true });

    fetchMock.mockClear();
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));
    expectDenied(await createGroupAnnouncement(1), "forbidden");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a missing record is refused", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    mockedFetchAPI.mockResolvedValue([]);

    expectDenied(await createDropletAnnouncement(404), "forbidden");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describeServerActionAuth("createFriendAnnouncement", {
  requireRole: mockedRequireRole,
  invoke: () => createFriendAnnouncement({ id: 1 }),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: OWNER, email: "me@northeastern.edu" }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([
        { id: 1, name: "Intro", firstName: "Ada", lastName: "L" },
      ] as never);
    },
    expect: (result) => expect(result).toEqual({ success: true }),
  },
  expectDenied,
});

it("createFriendAnnouncement posts as the caller", async () => {
  mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OWNER }));
  mockedFetchAPI.mockResolvedValue([
    { id: 1, name: "Intro", firstName: "Ada", lastName: "L" },
  ] as never);

  await createFriendAnnouncement({ id: 1 });

  expect(posted()[0]).toMatchObject({
    authorized_user: `doc${OWNER}`,
    content: "Ada L has completed Intro.",
    type: "friend",
  });
});

describeServerActionAuth("createWelcomeAnnouncements", {
  requireRole: mockedRequireRole,
  invoke: () => createWelcomeAnnouncements(),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: OWNER }),
    arrange: () => {
      mockedFetchAPI.mockResolvedValue([]);
    },
    expect: (result) => expect(result).toEqual({ success: true }),
  },
  expectDenied,
});

describe("createWelcomeAnnouncements", () => {
  it("posts the two fixed cards to the caller only", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OWNER }));
    mockedFetchAPI.mockResolvedValue([]);

    await createWelcomeAnnouncements();

    const rows = posted();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.authorized_user === `doc${OWNER}`)).toBe(true);
    expect(rows.every((r) => r.type === "system")).toBe(true);
  });
});

describe("createSystemAnnouncement (server-only)", () => {
  it("refuses a missing recipient, which would broadcast to everyone", async () => {
    const result = await createSystemAnnouncement("hi", 0);

    expect(result.success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("skips text the user already has", async () => {
    mockedFetchAPI.mockResolvedValue([{ id: 3 }]);

    expect(await createSystemAnnouncement("hi", OWNER)).toEqual({
      success: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("fetchUserAnnouncements", () => {
  it("returns nothing when signed out or the profile is not viewable", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    expect(await fetchUserAnnouncements(OWNER)).toEqual([]);

    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: OTHER }));
    mockCanView(null);
    expect(await fetchUserAnnouncements(OWNER)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

function mockCanView(value: Awaited<ReturnType<typeof canViewProfile>>) {
  jest.mocked(canViewProfile).mockResolvedValue(value);
}
