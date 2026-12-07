// Private playlists are only readable by their authors and admins (ODY-505).
import { getPlaylistBySlug } from "@/lib/requests/playlist-reads";
import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { authFixtures } from "@/testing/helpers/server-action-auth";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
const playlist = (isPublic: boolean) => ({
  id: 3,
  slug: "p",
  isPublic,
  authors: [{ id: 7 }],
});

beforeEach(() => jest.clearAllMocks());

describe("getPlaylistBySlug", () => {
  it("returns a public playlist to a signed-out visitor", async () => {
    mockedFetchAPI.mockResolvedValue([playlist(true)]);
    expect(await getPlaylistBySlug("p")).toMatchObject({ id: 3 });
    expect(mockedRequireRole).not.toHaveBeenCalled();
  });

  it("always asks for the authors so ownership can be checked", async () => {
    mockedFetchAPI.mockResolvedValue([playlist(true)]);
    await getPlaylistBySlug("p", { populate: { droplets: true } });
    expect(mockedFetchAPI.mock.calls[0][1].urlParams).toMatchObject({
      populate: { droplets: true, authors: { fields: ["id"] } },
    });
  });

  it.each([
    ["its author", authFixtures.as({ id: 7 }), true],
    ["a System Admin", authFixtures.admin(1), true],
    ["another user", authFixtures.as({ id: 99 }), false],
    ["a signed-out visitor", authFixtures.loggedOut(), false],
  ])("shows a private playlist to %s: %s", async (_who, gate, allowed) => {
    mockedRequireRole.mockResolvedValue(gate);
    mockedFetchAPI.mockResolvedValue([playlist(false)]);
    const result = await getPlaylistBySlug("p");
    expect(result?.id ?? null).toBe(allowed ? 3 : null);
  });
});
