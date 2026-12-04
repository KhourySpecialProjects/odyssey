/**
 * ODY-675: an enrollment completed by the completion backfill
 * also records its voyage steps (checkAndCompleteVoyageNode, which skips
 * steps already recorded).
 */

import {
  changeEnrollmentRating,
  recordMissingCompletion,
} from "@/lib/requests/enrollment";
import { checkAndCompleteVoyageNode } from "@/lib/requests/voyage-enrollment-server";
import { fetchAPI } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user-server";

jest.mock("@/lib/utils", () => ({
  fetchAPI: jest.fn(),
  flattenAttributes: jest.fn((data: unknown) => data),
  STRAPI_RESPONSE_FORMAT_HEADER: {},
}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));
jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
}));
jest.mock("@/lib/requests/voyage-enrollment-server", () => ({
  checkAndCompleteVoyageNode: jest.fn(),
}));

const mockedFetchAPI = jest.mocked(fetchAPI);
const fetchMock = jest.fn();
const okPut = {
  ok: true,
  status: 200,
  json: () => Promise.resolve({ data: { id: 24 } }),
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  global.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(okPut);
  jest.mocked(getCurrentUser).mockResolvedValue({ email: "s@x.edu" } as never);
  jest.mocked(getAuthorizedUserByEmail).mockResolvedValue({ id: 1 } as never);
  jest.mocked(checkAndCompleteVoyageNode).mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("changeEnrollmentRating (ODY-629)", () => {
  const owned = (overrides = {}) => [
    {
      id: 24,
      completionDate: null,
      authorizedUser: { id: 1 },
      droplet: { id: 9 },
      ...overrides,
    },
  ];
  const putBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);

  it("writes only the rating, never completion", async () => {
    mockedFetchAPI.mockResolvedValue(owned() as never);

    const result = await changeEnrollmentRating(4, "24");

    expect(result).toEqual({ success: true });
    expect(putBody().data).toEqual({ rating: 4 });
  });

  it("does not record voyage steps on rating", async () => {
    mockedFetchAPI.mockResolvedValue(owned() as never);

    await changeEnrollmentRating(4, "24");
    await changeEnrollmentRating(5, "24");

    expect(checkAndCompleteVoyageNode).not.toHaveBeenCalled();
  });

  it("asks for the droplet id along with the enrollment", async () => {
    mockedFetchAPI.mockResolvedValue(owned() as never);

    await changeEnrollmentRating(4, "24");

    expect(mockedFetchAPI.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        urlParams: expect.objectContaining({
          populate: {
            authorizedUser: { fields: ["id"] },
            droplet: { fields: ["id"] },
          },
        }),
      }),
    );
  });

  it("does not report success when the rating write fails", async () => {
    mockedFetchAPI.mockResolvedValue(owned() as never);
    fetchMock.mockResolvedValue({ ok: false, status: 500 });

    const result = await changeEnrollmentRating(4, "24");

    expect(result.success).toBe(false);
  });
});

describe("recordMissingCompletion", () => {
  const enrollment = (overrides = {}) => [
    {
      id: "123",
      viewedLessons: [{ id: 1 }, { id: 2 }],
      isComplete: false,
      completionDate: null,
      authorizedUser: { id: 1 },
      droplet: { id: 9, lessons: [{ id: 1 }, { id: 2 }] },
      ...overrides,
    },
  ];

  it("records the droplet's voyage steps when it backfills completion", async () => {
    mockedFetchAPI.mockResolvedValue(enrollment() as never);

    const result = await recordMissingCompletion("123");

    expect(result).toEqual({ success: true, updated: true });
    expect(checkAndCompleteVoyageNode).toHaveBeenCalledWith(9, 1);
  });

  it("leaves voyage steps alone when nothing needed backfilling", async () => {
    mockedFetchAPI.mockResolvedValue(
      enrollment({ viewedLessons: [{ id: 1 }] }) as never,
    );

    const result = await recordMissingCompletion("123");

    expect(result).toEqual({ success: true, updated: false });
    expect(checkAndCompleteVoyageNode).not.toHaveBeenCalled();
  });
});
