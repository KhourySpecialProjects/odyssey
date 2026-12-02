import { pickDropletBadge } from "@/lib/actions/droplet-badge";
import { loadDropletForWrite } from "@/lib/auth/review-freeze";
import { requireRole } from "@/lib/auth/require-role";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { makeFetchResponse, mockGlobalFetch } from "@/lib/testing/mock-helpers";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import { revalidateTag } from "next/cache";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/auth/review-freeze", () => ({
  loadDropletForWrite: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));

const mockedRequireRole = jest.mocked(requireRole);
const mockedLoad = jest.mocked(loadDropletForWrite);
let fetchMock: jest.MockedFunction<typeof fetch>;

const droplet = (over: Record<string, unknown> = {}) => ({
  id: 5,
  documentId: "doc5",
  name: "d",
  inReview: false,
  status: null,
  originalDropletId: null,
  ownerIds: [7],
  ...over,
});
const asAuthor = () =>
  mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
const store = (status = 200) =>
  fetchMock.mockResolvedValue(
    makeFetchResponse(
      { data: { id: 2, dropletId: 5, title: "Ripple", emblemSvg: "<svg/>" } },
      status,
    ),
  );
const pickBody = () => JSON.parse(String(fetchMock.mock.calls[0][1]?.body));

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  process.env.NEXT_PUBLIC_STRAPI_API_URL = "https://strapi.test";
  mockedLoad.mockResolvedValue(droplet());
  store();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

describeServerActionAuth("pickDropletBadge", {
  requireRole: mockedRequireRole,
  invoke: () => pickDropletBadge(5, 2),
  mutations: () => [fetchMock, jest.mocked(revalidateTag)],
  denial: { kind: "owner", nonOwner: authFixtures.as({ id: 99 }) },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: (r, code) =>
    expect(r).toEqual({ ok: false, error: code, data: null }),
});

describe("pickDropletBadge", () => {
  it("posts the trimmed title, revalidates and returns the badge", async () => {
    asAuthor();
    const result = await pickDropletBadge(5, 2, "  Ripple  ");
    expect(pickBody()).toEqual({
      dropletId: 5,
      optionId: 2,
      userId: 7,
      title: "Ripple",
    });
    expect(revalidateTag).toHaveBeenCalledWith("droplet-badge-5");
    expect(result).toEqual({
      ok: true,
      error: null,
      data: { dropletId: 5, title: "Ripple", emblemSvg: "<svg/>" },
    });
  });

  it.each([
    [
      "a non-author Content Editor",
      { id: 99, roles: [AuthorizedUserRoleTitle.ContentEditor] },
      {},
      "forbidden",
    ],
    [
      "a non-author Faculty member",
      { id: 99, roles: [AuthorizedUserRoleTitle.Faculty] },
      {},
      "forbidden",
    ],
    ["an author while in review", { id: 7 }, { inReview: true }, "in_review"],
  ])("refuses %s without posting", async (_l, user, over, error) => {
    mockedRequireRole.mockResolvedValue(authFixtures.as(user));
    mockedLoad.mockResolvedValue(droplet(over));
    expect(await pickDropletBadge(5, 2)).toMatchObject({ ok: false, error });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets a non-author System Admin pick", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(99));
    expect(await pickDropletBadge(5, 2)).toMatchObject({ ok: true });
  });

  describe("an edit draft", () => {
    const arrange = (liveOwners: number[]) =>
      mockedLoad.mockImplementation(async (id) =>
        id === 5
          ? droplet({ originalDropletId: 7, ownerIds: [7] })
          : droplet({ id: 7, ownerIds: liveOwners }),
      );

    it("saves on the live droplet", async () => {
      asAuthor();
      arrange([7]);
      await pickDropletBadge(5, 2);
      expect(pickBody().dropletId).toBe(7);
      expect(revalidateTag).toHaveBeenCalledWith("droplet-badge-7");
    });

    it("refuses an author of the draft who is not an author of the live droplet", async () => {
      asAuthor();
      arrange([99]);
      expect(await pickDropletBadge(5, 2)).toMatchObject({
        ok: false,
        error: "forbidden",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  it.each([
    ["an empty title", 5, 2, ""],
    ["a blank title", 5, 2, "   "],
    ["a 61-character title", 5, 2, "a".repeat(61)],
    ["a zero droplet id", 0, 2, undefined],
    ["a zero option id", 5, 0, undefined],
  ])("returns invalid_input for %s before any fetch", async (_l, d, o, t) => {
    asAuthor();
    expect(await pickDropletBadge(d, o, t)).toMatchObject({
      ok: false,
      error: "invalid_input",
    });
    expect(mockedLoad).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [409, "already_picked"],
    [404, "not_found"],
    [400, "invalid_input"],
    [500, "failed"],
  ])("maps a store %i to %s", async (status, error) => {
    asAuthor();
    store(status);
    expect(await pickDropletBadge(5, 2)).toMatchObject({ ok: false, error });
  });

  it("returns not_found for a missing droplet and failed for a throwing lookup", async () => {
    asAuthor();
    mockedLoad.mockResolvedValue(null);
    expect(await pickDropletBadge(5, 2)).toMatchObject({ error: "not_found" });
    mockedLoad.mockRejectedValue(new Error("boom"));
    expect(await pickDropletBadge(5, 2)).toMatchObject({ error: "failed" });
  });
});
