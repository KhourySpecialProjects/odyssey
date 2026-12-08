import { act, renderHook } from "@testing-library/react";
import { useHeaderOffset } from "@/hooks/use-header-offset";

// Fixed elements sit under the site header (ODY-1044). jsdom has no layout,
// so the header's height is stubbed.

const makeHeader = (height: number, hidden = false) => {
  const header = document.createElement("header");
  header.setAttribute("data-site-header", "");
  if (hidden) header.setAttribute("data-hidden", "true");
  header.getBoundingClientRect = () => ({ height }) as DOMRect;
  document.body.appendChild(header);
  return header;
};

describe("useHeaderOffset", () => {
  let resizeCallback: () => void;
  let resizeObserver: { observe: jest.Mock; disconnect: jest.Mock };
  let disconnectMutation: jest.Mock;
  const OriginalMutationObserver = global.MutationObserver;

  beforeEach(() => {
    document.body.innerHTML = "";
    resizeObserver = { observe: jest.fn(), disconnect: jest.fn() };
    (global.ResizeObserver as jest.Mock).mockImplementation((cb) => {
      resizeCallback = cb;
      return resizeObserver;
    });
    disconnectMutation = jest.fn();
  });

  afterEach(() => {
    global.MutationObserver = OriginalMutationObserver;
  });

  it("defaults to the 65px header when there is none", () => {
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current).toEqual({ height: 65, top: 65 });
  });

  it("measures the header and follows resizes", () => {
    const header = makeHeader(65);
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current).toEqual({ height: 65, top: 65 });
    expect(resizeObserver.observe).toHaveBeenCalledWith(header);

    header.getBoundingClientRect = () => ({ height: 80 }) as DOMRect;
    act(() => resizeCallback());
    expect(result.current).toEqual({ height: 80, top: 80 });
  });

  it("returns top 0 while data-hidden is set, and back when it clears", async () => {
    const header = makeHeader(65, true);
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current).toEqual({ height: 65, top: 0 });

    await act(async () => {
      header.removeAttribute("data-hidden");
    });
    expect(result.current.top).toBe(65);
    await act(async () => {
      header.setAttribute("data-hidden", "true");
    });
    expect(result.current.top).toBe(0);
  });

  it("disconnects both observers on unmount", () => {
    makeHeader(65);
    global.MutationObserver = class {
      observe = jest.fn();
      disconnect = disconnectMutation;
    } as unknown as typeof MutationObserver;
    const { unmount } = renderHook(() => useHeaderOffset());
    unmount();
    expect(resizeObserver.disconnect).toHaveBeenCalled();
    expect(disconnectMutation).toHaveBeenCalled();
  });
});
