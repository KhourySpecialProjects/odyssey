import { act, renderHook } from "@testing-library/react";
import { useHeaderOffset } from "@/hooks/use-header-offset";

// Fixed elements sit under the site header (ODY-1044). jsdom has no layout,
// so heights are stubbed. The header lives in the layout's sticky wrapper with
// the banners around it (`banners`: their total height, 0 in production).

const stub = (el: HTMLElement, height: number) => {
  el.getBoundingClientRect = () => ({ height }) as DOMRect;
};

const makeHeader = (height: number, hidden = false, banners = 0) => {
  const stack = document.createElement("div");
  stack.setAttribute("data-site-header-stack", "");
  const header = document.createElement("header");
  header.setAttribute("data-site-header", "");
  if (hidden) header.setAttribute("data-hidden", "true");
  stub(header, height);
  stub(stack, height + banners);
  stack.appendChild(header);
  document.body.appendChild(stack);
  return { header, stack };
};

// The header only slides away below md, so `top` depends on the media query.
let mediaListeners: Array<() => void>;
let mediaMatches: boolean;
let removeListener: jest.Mock;
const mockBelowMd = (matches: boolean) => {
  mediaMatches = matches;
  mediaListeners = [];
  removeListener = jest.fn((_: string, cb: () => void) => {
    mediaListeners = mediaListeners.filter((l) => l !== cb);
  });
  (window.matchMedia as jest.Mock).mockImplementation((query: string) => ({
    get matches() {
      return mediaMatches;
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => mediaListeners.push(cb),
    removeEventListener: removeListener,
  }));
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
    mockBelowMd(false);
  });

  afterEach(() => {
    global.MutationObserver = OriginalMutationObserver;
  });

  it("defaults to the 65px header when there is none", () => {
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current).toEqual({ height: 65, top: 65 });
  });

  it("measures the header and follows resizes", () => {
    const { header, stack } = makeHeader(65);
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current).toEqual({ height: 65, top: 65 });
    expect(resizeObserver.observe).toHaveBeenCalledWith(header);
    expect(resizeObserver.observe).toHaveBeenCalledWith(stack);

    stub(header, 80);
    stub(stack, 80);
    act(() => resizeCallback());
    expect(result.current).toEqual({ height: 80, top: 80 });
  });

  // Off production a 24px environment banner sits above the header.
  it("counts the banners stacked with the header, even once it slides away", () => {
    makeHeader(65, false, 24);
    expect(renderHook(() => useHeaderOffset()).result.current).toEqual({
      height: 89,
      top: 89,
    });
    document.body.innerHTML = "";
    mockBelowMd(true);
    makeHeader(65, true, 24);
    expect(renderHook(() => useHeaderOffset()).result.current).toEqual({
      height: 89,
      top: 24,
    });
  });

  it("returns top 0 while data-hidden is set below md, and back when it clears", async () => {
    mockBelowMd(true);
    const { header } = makeHeader(65, true);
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

  it("keeps top = height while hidden at md or wider", () => {
    makeHeader(65, true);
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current).toEqual({ height: 65, top: 65 });
    expect(window.matchMedia).toHaveBeenCalledWith("(max-width: 767.98px)");
  });

  it("updates top when the viewport crosses md while hidden", () => {
    makeHeader(65, true);
    const { result } = renderHook(() => useHeaderOffset());
    expect(result.current.top).toBe(65);

    act(() => {
      mediaMatches = true;
      mediaListeners.forEach((l) => l());
    });
    expect(result.current.top).toBe(0);

    act(() => {
      mediaMatches = false;
      mediaListeners.forEach((l) => l());
    });
    expect(result.current.top).toBe(65);
  });

  it("removes the media-query listener on unmount", () => {
    makeHeader(65);
    const { unmount } = renderHook(() => useHeaderOffset());
    expect(mediaListeners).toHaveLength(1);
    unmount();
    expect(removeListener).toHaveBeenCalledWith("change", expect.any(Function));
    expect(mediaListeners).toHaveLength(0);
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
