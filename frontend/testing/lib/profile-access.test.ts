import { canViewProfile } from "@/lib/auth/profile-access";
import { fetchAPI } from "@/lib/utils";
import { authFixtures } from "@/testing/helpers/server-action-auth";
import type { AuthUser } from "@/lib/auth/guards";

jest.mock("@/lib/utils", () => ({ fetchAPI: jest.fn() }));

const viewer = (id: number, roles: string[] = []) => {
  const result = authFixtures.as({ id, roles: roles as never });
  return (result as { user: AuthUser }).user;
};
const target = (over = {}) => ({
  id: 7,
  isPublic: false,
  blocked: [{ id: 3 }],
  was_blocked: [],
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe("canViewProfile", () => {
  it.each([
    ["your own private profile", viewer(7), {}],
    ["a public profile", viewer(99), { isPublic: true }],
    ["a private profile, for a System Admin", viewer(99, ["System Admin"]), {}],
  ])("allows %s", async (_n, who, over) => {
    jest.mocked(fetchAPI).mockResolvedValue([target(over)]);

    expect(await canViewProfile(who, 7)).toMatchObject({ id: 7 });
  });

  it("denies a private profile to a stranger", async () => {
    jest.mocked(fetchAPI).mockResolvedValue([target()]);

    expect(await canViewProfile(viewer(99), 7)).toBeNull();
  });

  it("returns the blocked lists from Strapi", async () => {
    jest.mocked(fetchAPI).mockResolvedValue([target()]);

    expect(await canViewProfile(viewer(7), 7)).toEqual(
      expect.objectContaining({ blocked: [{ id: 3 }], was_blocked: [] }),
    );
  });

  it.each([0, -1, 1.5, NaN])("refuses id %p without a query", async (id) => {
    expect(await canViewProfile(viewer(7), id)).toBeNull();
    expect(fetchAPI).not.toHaveBeenCalled();
  });

  it("denies an unknown profile", async () => {
    jest.mocked(fetchAPI).mockResolvedValue([]);

    expect(await canViewProfile(viewer(7), 7)).toBeNull();
  });
});
