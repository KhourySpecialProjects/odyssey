import { act, renderHook } from "@testing-library/react";
import { useAutosave } from "@/hooks/use-autosave";

const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe("useAutosave", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("keeps newer edits after a failed save and sends them with the next save", async () => {
    const save = jest
      .fn<Promise<boolean>, [string]>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const { result } = renderHook(() => useAutosave(save, "old"));

    act(() => result.current.schedule("one"));
    await advance(800);
    expect(result.current.state).toBe("error");

    act(() => result.current.schedule("two"));
    await advance(800);

    expect(save).toHaveBeenLastCalledWith("two");
    expect(result.current.state).toBe("saved");
  });

  it("retries the failed value with flush", async () => {
    const save = jest
      .fn<Promise<boolean>, [string]>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const { result } = renderHook(() => useAutosave(save, "old"));

    act(() => result.current.schedule("one"));
    await advance(800);
    await act(async () => {
      await result.current.flush();
    });

    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith("one");
  });
});
