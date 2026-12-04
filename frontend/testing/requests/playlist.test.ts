// Playlist writes: who may call them, and what they send to Strapi (ODY-505).
import {
  archivePlaylist,
  createPlaylist,
  deletePlaylist,
  getPickablePlaylists,
  updatePlaylist,
} from "@/lib/requests/playlist";
import {
  getPlaylistAuthors,
  getPlaylists,
} from "@/lib/requests/playlist-reads";
import { requireRole } from "@/lib/auth/require-role";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
<<<<<<< HEAD
import { makeEmptyResponse } from "@/lib/testing/mock-helpers";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user-server";
=======
>>>>>>> origin/develop
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import {
  makeEmptyResponse,
  makeFetchResponse,
  mockGlobalFetch,
} from "@/lib/testing/mock-helpers";
import {
  resolveDocumentIds,
  StrapiEntryNotFoundError,
  strapiEntryUrl,
} from "@/lib/strapi-document-id";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/requests/playlist-reads", () => ({
  getPlaylistAuthors: jest.fn(),
  getPlaylists: jest.fn(),
}));
jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedAuthors = jest.mocked(getPlaylistAuthors);
const mockedRevalidateTag = jest.mocked(revalidateTag);

<<<<<<< HEAD
jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
}));
=======
/** A playlist whose only author is authorized user 7. */
const ownedBySeven = { id: 10, documentId: "pl10", authorIds: [7] };
const input = {
  name: "P",
  description: "d",
  isPublic: true,
  droplets: [{ id: 1 }, { id: 2 }],
};
>>>>>>> origin/develop

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  mockedAuthors.mockResolvedValue(ownedBySeven);
  mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
});

const denied = (result: unknown, code: string) =>
  expect(result).toEqual({ ok: false, error: code, data: null });

describeServerActionAuth("createPlaylist", {
  requireRole: mockedRequireRole,
  invoke: () => createPlaylist({ ...input }),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    },
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied,
});

describeServerActionAuth("updatePlaylist", {
  requireRole: mockedRequireRole,
  invoke: () => updatePlaylist(10, { ...input }),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "owner", nonOwner: authFixtures.as({ id: 99 }) },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 10 } }));
    },
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied,
});

describeServerActionAuth("deletePlaylist", {
  requireRole: mockedRequireRole,
  invoke: () => deletePlaylist(10),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "owner", nonOwner: authFixtures.as({ id: 99 }) },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      fetchMock.mockResolvedValue(makeEmptyResponse(204));
    },
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied,
});

describeServerActionAuth("archivePlaylist", {
  requireRole: mockedRequireRole,
  invoke: () => archivePlaylist({ id: 10 }, true),
  mutations: () => [fetchMock, mockedRevalidateTag],
  denial: { kind: "owner", nonOwner: authFixtures.as({ id: 99 }) },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      fetchMock.mockResolvedValue(makeFetchResponse({}));
    },
    expect: (r) => expect(r).toEqual({ success: true }),
  },
  expectDenied: (r, code) => expect(r).toEqual({ success: false, error: code }),
});

describe("admins", () => {
  it.each([
    ["updatePlaylist", () => updatePlaylist(10, { ...input })],
    ["deletePlaylist", () => deletePlaylist(10)],
    ["archivePlaylist", () => archivePlaylist({ id: 10 }, true)],
  ])("%s lets a System Admin who isn't the author through", async (_n, run) => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(1));
    fetchMock.mockResolvedValue(makeEmptyResponse(204));
    await run();
    expect(fetchMock).toHaveBeenCalled();
  });
});

describe("what the writes send", () => {
  beforeEach(() => {
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 10 } }));
  });

  it("createPlaylist makes the session user the author and ignores any client author", async () => {
    // A forged author field is not part of the signature; it must not be read.
    await createPlaylist({ ...input, author: { id: 99 }, userId: 99 } as never);

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.data.authors).toEqual({ connect: ["doc7"] });
    expect(body.data.droplets).toEqual({ connect: ["doc1", "doc2"] });
    expect(mockedRevalidateTag).toHaveBeenCalledWith(CACHE_TAGS.userContent(7));
    expect(mockedRevalidateTag).not.toHaveBeenCalledWith(
      CACHE_TAGS.allUserContent,
    );
  });

  it("updatePlaylist PUTs to the fetched playlist with droplet documentIds and regenerateSlug false", async () => {
    await updatePlaylist(10, { ...input, slug: "p" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/playlists\/pl10$/);
    expect(JSON.parse(String(init?.body)).data).toMatchObject({
      droplets: { set: ["doc1", "doc2"] },
      regenerateSlug: false,
    });
  });

  it("updatePlaylist returns Not Found when the playlist is gone", async () => {
    mockedAuthors.mockResolvedValue(null);
    denied(await updatePlaylist(10, { ...input }), "Not Found");
    jest
      .mocked(strapiEntryUrl)
      .mockRejectedValueOnce(new StrapiEntryNotFoundError("gone"));
    mockedAuthors.mockResolvedValue(ownedBySeven);
    denied(await updatePlaylist(10, { ...input }), "Not Found");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("deletePlaylist revalidates the global sweeps", async () => {
    fetchMock.mockResolvedValue(makeEmptyResponse(204));
    expect(await deletePlaylist(10)).toEqual({
      ok: true,
      error: null,
      data: null,
    });
    for (const tag of [
      CACHE_TAGS.playlists,
      CACHE_TAGS.authors,
      CACHE_TAGS.allGroups,
      CACHE_TAGS.allUserContent,
      CACHE_TAGS.allUserDashboards,
    ])
      expect(mockedRevalidateTag).toHaveBeenCalledWith(tag);
  });

  it("archivePlaylist ignores a client documentId and PUTs to the fetched playlist", async () => {
    await archivePlaylist({ id: 10, documentId: "forged" } as never, true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/playlists\/pl10$/);
    expect(JSON.parse(String(init?.body))).toEqual({
      data: { isArchived: true },
    });
  });
});

describe("restored behaviour (from develop)", () => {
  const failed = (message: string) =>
    makeFetchResponse({ error: { message } }, 400);

  it.each([
    ["createPlaylist", () => createPlaylist({ ...input }), "Creation failed"],
    ["updatePlaylist", () => updatePlaylist(10, { ...input }), "Update failed"],
  ])(
    "%s returns Strapi's error and revalidates nothing on failure",
    async (_n, run, message) => {
      fetchMock.mockResolvedValue(failed(message));
      denied(await run(), message);
      expect(mockedRevalidateTag).not.toHaveBeenCalled();
    },
  );

  it("createPlaylist scopes the /dashboard invalidation to the author too", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    await createPlaylist({ ...input });
    expect(mockedRevalidateTag).toHaveBeenCalledWith(CACHE_TAGS.playlists);
    expect(mockedRevalidateTag).toHaveBeenCalledWith(
      CACHE_TAGS.userDashboard(7),
    );
    expect(mockedRevalidateTag).not.toHaveBeenCalledWith(
      CACHE_TAGS.allUserDashboards,
    );
  });

  it("createPlaylist returns an error result when a related entry is gone", async () => {
    jest
      .mocked(resolveDocumentIds)
      .mockRejectedValueOnce(new StrapiEntryNotFoundError("gone"));
    denied(await createPlaylist({ ...input }), "Failed to create playlist");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("create and update resolve droplets from numeric ids and ignore client documentIds", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 10 } }));
    const forged = {
      ...input,
      droplets: [{ id: 1, documentId: "forgedDroplet" }],
    };
    await createPlaylist(forged);
    await updatePlaylist(10, forged);

    const [create, update] = fetchMock.mock.calls.map((c) =>
      JSON.parse(String(c[1]?.body)),
    );
    expect(create.data.droplets).toEqual({ connect: ["doc1"] });
    expect(update.data.droplets).toEqual({ set: ["doc1"] });
  });

  it("deletePlaylist treats an empty 204 as success and keeps the full tag sweep", async () => {
    fetchMock.mockResolvedValue(makeEmptyResponse(204));
    expect(await deletePlaylist(10)).toEqual({
      ok: true,
      error: null,
      data: null,
    });
    expect(mockedRevalidateTag).toHaveBeenCalledTimes(5);
  });

  it("deletePlaylist returns an error and revalidates nothing on failure", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({}, 500));
    denied(await deletePlaylist(10), "Failed to delete playlist.");
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    "archivePlaylist(%s) sends isArchived and revalidates",
    async (state) => {
      fetchMock.mockResolvedValue(makeFetchResponse({}));
      expect(await archivePlaylist({ id: 10 }, state)).toEqual({
        success: true,
      });
      expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
        data: { isArchived: state },
      });
      expect(mockedRevalidateTag).toHaveBeenCalledWith(CACHE_TAGS.playlists);
    },
  );

  it("archivePlaylist does not revalidate on failure", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({}, 400));
    expect(await archivePlaylist({ id: 10 }, true)).toEqual({
      success: false,
      error: expect.any(Error),
    });
    expect(mockedRevalidateTag).not.toHaveBeenCalled();
  });
});

describe("getPickablePlaylists", () => {
  it("returns the fixed public list for a signed-in caller and nothing otherwise", async () => {
    jest.mocked(getPlaylists).mockResolvedValue([{ id: 1 }] as never);
    expect(await getPickablePlaylists()).toEqual([{ id: 1 }]);
    expect(getPlaylists).toHaveBeenCalledWith();

    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    expect(await getPickablePlaylists()).toEqual([]);
  });
});
