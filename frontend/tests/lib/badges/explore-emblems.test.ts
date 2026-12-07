import { getEmblemUrls } from "@/lib/badges/explore-emblems";
import { getPickedBadges } from "@/lib/requests/droplet-badge";

jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" stroke="#204F66" fill="none"/></svg>';
const mock = getPickedBadges as jest.Mock;

describe("getEmblemUrls", () => {
  beforeEach(() => {
    mock.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  it("chunks lookups over 100 ids", async () => {
    mock.mockResolvedValue({ ok: true, data: [] });
    await getEmblemUrls(Array.from({ length: 230 }, (_, i) => i + 1));
    expect(mock.mock.calls.map((c) => c[0].length)).toEqual([100, 100, 30]);
  });

  it("maps droplet ids to sanitized data URLs", async () => {
    mock.mockResolvedValue({
      ok: true,
      data: [{ dropletId: 5, title: "t", emblemSvg: svg }],
    });
    const urls = await getEmblemUrls([5, 6]);
    expect(urls[5]).toMatch(/^data:image\/svg\+xml/);
    expect(urls[6]).toBeUndefined();
  });

  it("returns what it has when a read rejects or fails", async () => {
    mock
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({ ok: false, error: "failed" });
    await expect(
      getEmblemUrls(Array.from({ length: 150 }, (_, i) => i + 1)),
    ).resolves.toEqual({});
  });

  it("skips the request with no ids", async () => {
    await getEmblemUrls([]);
    expect(mock).not.toHaveBeenCalled();
  });
});
