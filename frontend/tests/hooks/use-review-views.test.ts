import { act, renderHook } from "@testing-library/react";
import { reviewViewsKey, useReviewViews } from "@/hooks/use-review-views";

const args = { dropletId: 3, round: 1, reviewerId: 9 };

beforeEach(() => {
  localStorage.clear();
  jest.restoreAllMocks();
});

describe("useReviewViews", () => {
  it("reads back what was marked, per round and reviewer", () => {
    const first = renderHook(() => useReviewViews(args));
    act(() => first.result.current.markViewed(5));
    expect(first.result.current.viewed.has(5)).toBe(true);
    expect(localStorage.getItem("review-viewed:3:1:9")).toBe("[5]");

    expect([
      ...renderHook(() => useReviewViews(args)).result.current.viewed,
    ]).toEqual([5]);
    for (const other of [
      { ...args, round: 2 },
      { ...args, reviewerId: 8 },
    ]) {
      expect(
        renderHook(() => useReviewViews(other)).result.current.viewed.size,
      ).toBe(0);
    }
    expect(reviewViewsKey(3, 1, 9)).toBe("review-viewed:3:1:9");
  });

  it("syncs a second instance in the same tab", () => {
    const a = renderHook(() => useReviewViews(args));
    const b = renderHook(() => useReviewViews(args));
    act(() => a.result.current.markViewed(7));
    expect(b.result.current.viewed.has(7)).toBe(true);
  });

  it("ignores malformed JSON", () => {
    localStorage.setItem("review-viewed:3:1:9", "{nope");
    const { result } = renderHook(() => useReviewViews(args));
    expect(result.current.viewed.size).toBe(0);
  });

  it("renders empty and keeps the view in memory when storage throws", () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(() => useReviewViews(args));
    expect(result.current.viewed.size).toBe(0);
    act(() => result.current.markViewed(4));
    expect(result.current.viewed.has(4)).toBe(true);
  });
});
