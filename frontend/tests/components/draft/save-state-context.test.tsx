import { act, render, renderHook, screen } from "@testing-library/react";
import {
  SaveStateProvider,
  useSaveState,
  useSaveTracker,
} from "@/components/draft/save-state-context";

let tracker: ReturnType<typeof useSaveTracker>;
let state: ReturnType<typeof useSaveState>;
let writerRenders = 0;

function Writer() {
  tracker = useSaveTracker();
  writerRenders++;
  return null;
}
function Probe() {
  state = useSaveState();
  return <span>{state?.summary.kind}</span>;
}
const setup = () =>
  render(
    <SaveStateProvider>
      <Writer />
      <Probe />
    </SaveStateProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  writerRenders = 0;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("SaveStateProvider", () => {
  it("shows saved after change then a successful run", async () => {
    setup();
    act(() => tracker.change("k"));
    expect(screen.getByText("saving")).toBeInTheDocument();
    await act(() => tracker.run("k", async () => "saved"));
    expect(screen.getByText("saved")).toBeInTheDocument();
  });

  it("shows error when the save rejects", async () => {
    setup();
    act(() => tracker.change("k"));
    await act(() => tracker.run("k", () => Promise.reject(new Error("x"))));
    expect(screen.getByText("error")).toBeInTheDocument();
  });

  it("retry calls the latest retry; removing it disables retry", async () => {
    setup();
    const first = jest.fn();
    const latest = jest.fn();
    act(() => tracker.change("k"));
    await act(() => tracker.run("k", async () => "failed"));
    act(() => {
      tracker.setRetry("k", first);
      tracker.setRetry("k", latest);
    });
    expect(state?.canRetry).toBe(true);
    act(() => state?.retry());
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    act(() => tracker.setRetry("k", null));
    expect(state?.canRetry).toBe(false);
  });

  it("keeps the tracker stable and writers unrendered across state changes", async () => {
    setup();
    const before = tracker;
    const renders = writerRenders;
    act(() => tracker.change("k"));
    await act(() => tracker.run("k", async () => "saved"));
    expect(tracker).toBe(before);
    expect(writerRenders).toBe(renders);
  });

  it("outside a provider runs save and returns its outcome", async () => {
    const { result } = renderHook(() => useSaveTracker());
    await expect(result.current.run("k", async () => "failed")).resolves.toBe(
      "failed",
    );
    expect(renderHook(() => useSaveState()).result.current).toBeNull();
  });
});
