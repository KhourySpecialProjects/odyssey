import { createSystemAnnouncement } from "@/lib/system-announcement";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { makeFetchResponse, mockGlobalFetch } from "@/lib/testing/mock-helpers";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  jest.mocked(fetchAPI).mockResolvedValue([]);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("createSystemAnnouncement", () => {
  it("posts a system announcement to the recipient and revalidates", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));

    const result = await createSystemAnnouncement("Maintenance", 5);

    expect(result).toEqual({ success: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/api/announcements");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body)).data).toMatchObject({
      content: "Maintenance",
      authorized_user: "doc5",
      type: "system",
      firstCreated: expect.any(String),
    });
    expect(revalidateTag).toHaveBeenCalledWith("announcements");
  });

  it("returns the error when the API refuses", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({}, 400));

    expect(await createSystemAnnouncement("Test", 5)).toEqual({
      success: false,
      error: expect.any(Error),
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
