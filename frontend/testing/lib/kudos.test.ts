import { giveKudos } from "@/lib/kudos";
import { requireRole } from "@/lib/auth/require-role";
import { getCachedUserSocial } from "@/lib/requests/cached";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import { makeFetchResponse, mockGlobalFetch } from "@/lib/testing/mock-helpers";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/requests/cached", () => ({ getCachedUserSocial: jest.fn() }));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));

const mockedRequireRole = jest.mocked(requireRole);
const mockedFetchAPI = jest.mocked(fetchAPI);
let fetchMock: jest.MockedFunction<typeof fetch>;

const ME = 7;
const FRIEND = 3;
const card = (over = {}) => ({
  id: 11,
  type: "friend",
  authorized_user: { id: FRIEND },
  kudosGiven: [],
  droplet: { id: 4, name: "Intro" },
  ...over,
});
const arrange = (over = {}, friendIds = [ME, FRIEND]) => {
  mockedFetchAPI.mockResolvedValue([card(over)] as never);
  jest.mocked(getCachedUserSocial).mockResolvedValue({
    firstName: "Ada",
    lastName: "L",
    friendships: [{ authorized_users: friendIds.map((id) => ({ id })) }],
  } as never);
};

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describeServerActionAuth("giveKudos", {
  requireRole: mockedRequireRole,
  invoke: () => giveKudos(11),
  mutations: () => [fetchMock, jest.mocked(revalidateTag)],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: ME }),
    arrange: () => arrange(),
    expect: (result) => expect(result).toEqual({ success: true, error: null }),
  },
  expectDenied: (result, code) =>
    expect(result).toEqual({ success: false, error: code }),
});

describe("giveKudos checks the announcement", () => {
  beforeEach(() =>
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: ME })),
  );

  it.each([
    ["is not a friend's completion", { type: "system" }, [ME, FRIEND]],
    ["is the caller's own", { authorized_user: { id: ME } }, [ME]],
    ["is by someone who is not a friend", {}, [ME]],
    ["has no droplet", { droplet: null }, [ME, FRIEND]],
  ])("refuses a card that %s", async (_n, over, friends) => {
    arrange(over, friends);

    expect(await giveKudos(11)).toEqual({ success: false, error: "forbidden" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not give kudos twice", async () => {
    arrange({ kudosGiven: [{ id: ME }] });

    expect(await giveKudos(11)).toEqual({ success: true, error: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("names the droplet from the card, and the giver from the session", async () => {
    arrange();

    await giveKudos(11);

    const body = JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).data;
    expect(body.content).toBe("Ada L has given you kudos for completing Intro");
    expect(body.authorized_user).toBe(`doc${ME}`);
  });
});

describe("giveKudos writes", () => {
  const ok = () => makeFetchResponse({ data: { id: 1 } });
  const bad = () => makeFetchResponse({}, 400);
  const sent = (n: number) => fetchMock.mock.calls[n];
  const bodyOf = (n: number) => JSON.parse(String(sent(n)[1]?.body)).data;

  beforeEach(() => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: ME }));
    arrange();
  });

  it("connects the giver to the card, then posts a kudos announcement", async () => {
    fetchMock.mockResolvedValue(ok());

    expect(await giveKudos(11)).toEqual({ success: true, error: null });

    expect(String(sent(0)[0])).toContain("/api/announcements/doc11");
    expect(sent(0)[1]?.method).toBe("PUT");
    expect(bodyOf(0)).toEqual({ kudosGiven: { connect: [`doc${ME}`] } });
    expect(sent(1)[1]?.method).toBe("POST");
    expect(bodyOf(1)).toMatchObject({
      type: "kudos",
      droplet: "doc4",
      firstCreated: expect.any(String),
    });
    expect(jest.mocked(revalidateTag)).toHaveBeenCalledWith("announcements");
  });

  it.each([
    ["updating the kudos status", [bad()], 1],
    ["creating the announcement", [ok(), bad()], 2],
    ["the network", [new Error("Network error")], 1],
  ])("fails without revalidating when %s fails", async (_n, steps, calls) => {
    steps.forEach((step) =>
      step instanceof Error
        ? fetchMock.mockRejectedValueOnce(step)
        : fetchMock.mockResolvedValueOnce(step),
    );

    expect(await giveKudos(11)).toEqual({ success: false, error: "failed" });
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    expect(jest.mocked(revalidateTag)).not.toHaveBeenCalled();
  });
});
