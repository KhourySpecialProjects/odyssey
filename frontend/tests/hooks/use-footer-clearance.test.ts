import { renderHook } from "@testing-library/react";
import { useFooterClearance } from "@/hooks/use-footer-clearance";

describe("useFooterClearance", () => {
  let footer: HTMLElement;
  let panel: HTMLElement;
  const footerTop = (top: number) =>
    jest
      .spyOn(footer, "getBoundingClientRect")
      .mockReturnValue({ top } as DOMRect);

  beforeEach(() => {
    global.ResizeObserver = class {
      observe() {}
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    footer = document.createElement("footer");
    footer.id = "site-footer";
    panel = document.createElement("div");
    document.body.append(footer, panel);
  });
  afterEach(() => {
    footer.remove();
    panel.remove();
  });

  it("lifts the bottom edge by however much of the footer is on screen", () => {
    footerTop(650);
    renderHook(() => useFooterClearance(panel, true));
    expect(panel.style.bottom).toBe("150px");

    footerTop(900);
    window.dispatchEvent(new Event("scroll"));
    expect(panel.style.bottom).toBe("0px");
  });

  it("leaves the panel alone below sm, and clears the style when it stops", () => {
    footerTop(650);
    const { rerender } = renderHook(({ on }) => useFooterClearance(panel, on), {
      initialProps: { on: true },
    });
    expect(panel.style.bottom).toBe("150px");

    rerender({ on: false });
    expect(panel.style.bottom).toBe("");
  });
});
