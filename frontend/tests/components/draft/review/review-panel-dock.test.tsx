import { fireEvent, render, screen } from "@testing-library/react";
import { ReviewPanelDock } from "@/components/draft/review/review-panel-dock";

jest.mock("@/hooks/use-media-query", () => ({ useMediaQuery: () => true }));

describe("ReviewPanelDock without resize", () => {
  it("stays at 384 px with no handle", () => {
    render(
      <ReviewPanelDock mode="open" onOpen={jest.fn()} onCollapse={jest.fn()}>
        <p>content</p>
      </ReviewPanelDock>,
    );

    const aside = screen.getByRole("complementary", {
      name: "Scorecard",
    });
    expect(aside.style.getPropertyValue("--panel-w")).toBe("");
    expect(screen.queryByRole("separator")).not.toBeInTheDocument();
  });
});

describe("ReviewPanelDock and the site footer", () => {
  it("stops above the footer as it scrolls into view", () => {
    global.ResizeObserver = class {
      observe() {}
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    const footer = document.body.appendChild(document.createElement("footer"));
    footer.id = "site-footer";
    const top = jest
      .spyOn(footer, "getBoundingClientRect")
      .mockReturnValue({ top: 2000 } as DOMRect);
    render(
      <ReviewPanelDock mode="open" onOpen={jest.fn()} onCollapse={jest.fn()}>
        <p>content</p>
      </ReviewPanelDock>,
    );
    const aside = screen.getByRole("complementary", { name: "Scorecard" });
    expect(aside.style.bottom).toBe("0px");

    top.mockReturnValue({ top: 650 } as DOMRect);
    fireEvent.scroll(window);
    expect(aside.style.bottom).toBe("150px");
    footer.remove();
  });
});
