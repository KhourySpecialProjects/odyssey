import { CACHE_TAGS } from "@/lib/cache-tags";
import { getReviewQueueCount } from "@/lib/requests/review-queue";
import { makeFetchResponse, mockGlobalFetch } from "@/lib/testing/mock-helpers";

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.NEXT_PUBLIC_STRAPI_API_URL = "https://strapi.test";
  fetchMock = mockGlobalFetch();
});

describe("getReviewQueueCount (ODY-1001)", () => {
  it("counts in-review drafts with a one-row page, cached under the droplets tag", async () => {
    fetchMock.mockResolvedValue(
      makeFetchResponse({ data: [{}], meta: { pagination: { total: 4 } } }),
    );

    await expect(getReviewQueueCount()).resolves.toBe(4);

    const [url, init] = fetchMock.mock.calls[0];
    const query = decodeURIComponent(String(url));
    expect(query).toContain("/api/droplets?");
    expect(query).toContain("filters[inReview]=true");
    expect(query).toContain("filters[status]=draft");
    expect(query).toContain("pagination[pageSize]=1");
    expect((init as { next?: unknown }).next).toEqual({
      tags: [CACHE_TAGS.droplets],
      revalidate: 900,
    });
  });

  it("reads 0 when Strapi sends no pagination", async () => {
    fetchMock.mockResolvedValue(makeFetchResponse({ data: [] }));

    await expect(getReviewQueueCount()).resolves.toBe(0);
  });
});
