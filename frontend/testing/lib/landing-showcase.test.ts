import { getLandingShowcase } from "@/lib/landing-showcase";
import { getEmblemUrls } from "@/lib/badges/explore-emblems";
import { getDroplets } from "@/lib/requests/droplet";
import { getPickedBadges } from "@/lib/requests/droplet-badge";
import { getPlaylists } from "@/lib/requests/playlist-reads";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/requests/droplet", () => ({ getDroplets: jest.fn() }));
jest.mock("@/lib/requests/playlist-reads", () => ({ getPlaylists: jest.fn() }));
jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));
jest.mock("@/lib/badges/explore-emblems", () => ({ getEmblemUrls: jest.fn() }));

const droplets = getDroplets as jest.Mock;
const playlists = getPlaylists as jest.Mock;
const picked = getPickedBadges as jest.Mock;
const emblems = getEmblemUrls as jest.Mock;

const d = (id: number) => ({ id, name: `Droplet ${id}` });
const p = (id: number, size: number) => ({
  id,
  name: `Playlist ${id}`,
  droplets: Array.from({ length: size }, (_, i) => d(100 * id + i)),
});

beforeEach(() => {
  jest.clearAllMocks();
  emblems.mockResolvedValue({ 2: "data:image/svg+xml,two" });
  picked.mockResolvedValue({
    ok: true,
    data: [{ dropletId: 2, emblemSvg: "<svg/>" }],
  });
});

describe("getLandingShowcase", () => {
  it("shows the best rated first, topped up with the newest, without repeats", async () => {
    droplets
      .mockResolvedValueOnce([d(1), d(2)]) // rated
      .mockResolvedValueOnce([d(2), d(3), d(4)]); // newest
    playlists.mockResolvedValue([p(1, 2), p(2, 4), p(3, 1)]);

    const s = await getLandingShowcase();

    expect(s.droplets.map((x) => x.id)).toEqual([1, 2, 3]);
    expect(s.playlist?.id).toBe(2);
    expect(s.badge).toEqual({ title: "Droplet 2", emblemSvg: "<svg/>" });
    expect(s.emblemUrls).toEqual({ 2: "data:image/svg+xml,two" });
    expect(droplets.mock.calls[0][0]).toMatchObject({
      sort: ["averageRating:desc"],
      pagination: { pageSize: 3, page: 1 },
    });
  });

  it("keeps rendering when a read fails", async () => {
    droplets
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce([d(5)]);
    playlists.mockRejectedValue(new Error("down"));
    picked.mockResolvedValue({ ok: false, error: "invalid" });

    const s = await getLandingShowcase();

    expect(s.droplets.map((x) => x.id)).toEqual([5]);
    expect(s.playlist).toBeNull();
    expect(s.badge).toBeNull();
  });

  it("returns an empty showcase without asking for badges when Strapi is unreachable", async () => {
    droplets.mockRejectedValue(new Error("down"));
    playlists.mockRejectedValue(new Error("down"));

    const s = await getLandingShowcase();

    expect(s).toEqual({
      droplets: [],
      playlist: null,
      emblemUrls: {},
      badge: null,
    });
    expect(emblems).not.toHaveBeenCalled();
    expect(picked).not.toHaveBeenCalled();
  });
});
