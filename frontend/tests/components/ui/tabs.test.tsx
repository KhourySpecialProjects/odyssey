import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Tabs, TabLinks } from "@/components/ui/tabs";

const items = [
  { value: "a", label: "Alpha", count: 3, content: <div>Panel A</div> },
  { value: "b", label: "Beta", content: <div>Panel B</div> },
  { value: "c", label: "Gamma", disabled: true, content: <div>Panel C</div> },
];

describe("Tabs", () => {
  it("exposes a labelled tablist with the first tab selected", () => {
    render(<Tabs aria-label="Sections" items={items} />);
    expect(
      screen.getByRole("tablist", { name: "Sections" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Alpha/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Panel A");
  });

  it("keeps a font size on triggers and counts", () => {
    render(<Tabs aria-label="Sections" items={items} />);
    expect(screen.getByRole("tab", { name: "Alpha 3" })).toHaveClass("text-sm");
    expect(screen.getByText("3")).toHaveClass("text-xs");
  });

  it("renders counts", () => {
    render(<Tabs aria-label="Sections" items={items} />);
    expect(screen.getByRole("tab", { name: "Alpha 3" })).toBeInTheDocument();
  });

  it("reads the count label after the count", () => {
    render(
      <Tabs
        aria-label="Sections"
        items={[
          {
            value: "a",
            label: "Alpha",
            count: 4,
            countLabel: "unread",
            content: null,
          },
        ]}
      />,
    );
    expect(screen.getByRole("tab", { name: /4 unread/ })).toBeInTheDocument();
  });

  it("switches on click and unmounts inactive panels", async () => {
    const user = userEvent.setup();
    render(<Tabs aria-label="Sections" items={items} />);
    await user.click(screen.getByRole("tab", { name: "Beta" }));
    expect(screen.getByText("Panel B")).toBeInTheDocument();
    expect(screen.queryByText("Panel A")).not.toBeInTheDocument();
  });

  it("keeps inactive panels mounted and hidden with forceMount", () => {
    render(<Tabs aria-label="Sections" items={items} forceMount />);
    expect(screen.getByText("Panel B")).toBeInTheDocument();
    expect(
      screen.getByText("Panel B").closest("[role=tabpanel]"),
    ).toHaveAttribute("data-state", "inactive");
  });

  // Radix keeps an empty `hidden` div; a caller's `flex` would otherwise show it
  it("hides inactive panels even when contentClassName sets display", () => {
    const { container } = render(
      <Tabs
        aria-label="Sections"
        items={items}
        contentClassName="flex-1 flex"
      />,
    );
    const inactive = container.querySelectorAll(
      '[role=tabpanel][data-state="inactive"]',
    );
    expect(inactive).toHaveLength(2);
    inactive.forEach((panel) =>
      expect(panel).toHaveClass("data-[state=inactive]:hidden"),
    );
  });

  it("moves selection with arrow keys, Home and End, skipping disabled", async () => {
    const user = userEvent.setup();
    render(<Tabs aria-label="Sections" items={items} />);
    await user.tab();
    expect(screen.getByRole("tab", { name: /Alpha/ })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Alpha/ })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: /Alpha/ })).toHaveFocus();
  });

  it("drops the focus ring after a click but keeps it for keyboard focus", async () => {
    const user = userEvent.setup();
    render(<Tabs aria-label="Sections" items={items} />);
    const alpha = screen.getByRole("tab", { name: /Alpha/ });
    const beta = screen.getByRole("tab", { name: "Beta" });
    await user.click(beta);
    expect(beta).toHaveAttribute("data-pointer-focus");
    await user.keyboard("{ArrowLeft}");
    expect(alpha).toHaveFocus();
    expect(alpha).not.toHaveAttribute("data-pointer-focus");
    expect(beta).not.toHaveAttribute("data-pointer-focus");
  });

  it("does not select a disabled tab", async () => {
    const user = userEvent.setup();
    render(<Tabs aria-label="Sections" items={items} />);
    await user.click(screen.getByRole("tab", { name: "Gamma" }));
    expect(screen.getByText("Panel A")).toBeInTheDocument();
  });

  it("honours defaultValue", () => {
    render(<Tabs aria-label="Sections" items={items} defaultValue="b" />);
    expect(screen.getByText("Panel B")).toBeInTheDocument();
  });

  it("works controlled", async () => {
    const user = userEvent.setup();
    const onValueChange = jest.fn();
    function Controlled() {
      const [v, setV] = useState("a");
      return (
        <Tabs
          aria-label="Sections"
          items={items}
          value={v}
          onValueChange={(next) => {
            onValueChange(next);
            setV(next);
          }}
        />
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole("tab", { name: "Beta" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(screen.getByText("Panel B")).toBeInTheDocument();
  });
});

describe("TabLinks", () => {
  it("renders a nav of links with aria-current on the value", () => {
    render(
      <TabLinks
        aria-label="Pages"
        value="b"
        items={[
          { value: "a", label: "Alpha", href: "/a" },
          { value: "b", label: "Beta", count: 2, href: "/b" },
        ]}
      />,
    );
    expect(
      screen.getByRole("navigation", { name: "Pages" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Beta/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Alpha" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.getByRole("link", { name: "Alpha" })).toHaveAttribute(
      "href",
      "/a",
    );
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
