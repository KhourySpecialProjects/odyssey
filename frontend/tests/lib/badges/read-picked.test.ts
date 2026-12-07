import { readPickedBadges } from "@/lib/badges/read-picked";
import { getPickedBadges } from "@/lib/requests/droplet-badge";

jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

it("reads 250 ids in 3 calls of at most 100", async () => {
  (getPickedBadges as jest.Mock).mockImplementation(
    async (chunk: number[]) => ({
      ok: true,
      data: chunk.map((dropletId) => ({
        dropletId,
        title: "t",
        emblemSvg: "",
      })),
    }),
  );
  const result = await readPickedBadges(ids(250));
  expect(
    (getPickedBadges as jest.Mock).mock.calls.map((c) => c[0].length),
  ).toEqual([100, 100, 50]);
  expect(result).toHaveLength(250);
});

it("returns null when any call fails", async () => {
  (getPickedBadges as jest.Mock)
    .mockResolvedValueOnce({ ok: true, data: [] })
    .mockResolvedValueOnce({ ok: false, error: "boom" });
  expect(await readPickedBadges(ids(150))).toBeNull();
});
