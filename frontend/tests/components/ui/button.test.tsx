import { Button } from "@/components/ui/button";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";

describe("Button", () => {
  it("renders button with text", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText("Click me")).toBeInTheDocument();
  });

  it("handles click events", async () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    await userEvent.click(screen.getByText("Click me"));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("renders with different variants", () => {
    render(<Button variant="destructive">Delete</Button>);
    expect(screen.getByText("Delete")).toHaveClass("bg-danger-fill");
  });

  it("renders with before and after icons when asChild is true", () => {
    const beforeIcon = <span data-testid="before-icon">Before</span>;
    const afterIcon = <span data-testid="after-icon">After</span>;

    const { getByTestId } = render(
      <Button asChild before={beforeIcon} after={afterIcon}>
        <Link href="/">Link Text</Link>
      </Button>,
    );

    expect(getByTestId("before-icon")).toBeInTheDocument();
    expect(getByTestId("after-icon")).toBeInTheDocument();
  });

  it("renders icons with correct classes", () => {
    const icon = <span className="custom-class">Icon</span>;

    const { container } = render(<Button before={icon}>Test</Button>);

    const iconElement = container.querySelector(".custom-class");
    expect(iconElement).toHaveClass("w-4", "h-4");
  });
  it("renders children without icons when no before/after props provided", () => {
    const { container } = render(
      <Button asChild>
        <Link href="/">Link Text</Link>
      </Button>,
    );

    expect(container.textContent).toBe("Link Text");
  });

  describe("Button", () => {
    it("renders icon with correct size when using renderIcon", () => {
      const MockIcon = () => <svg data-testid="test-icon" />;

      render(<Button before={<MockIcon />}>Test Button</Button>);

      const icon = screen.getByTestId("test-icon");
      const iconWrapper = icon.parentElement;

      expect(iconWrapper).toHaveClass("inline-flex bg-accent");
    });

    it("applies icon classes while preserving custom classes", () => {
      const MockIcon = () => (
        <svg className="custom-class" data-testid="test-icon" />
      );

      render(<Button before={<MockIcon />}>Test Button</Button>);

      const icon = screen.getByTestId("test-icon");
      const iconWrapper = icon.parentElement;

      expect(iconWrapper).toHaveClass("inline-flex text-on-accent");
    });
  });

  describe("variants and sizes", () => {
    it.each([
      ["brand", "bg-accent"],
      ["outline", "border-input"],
      ["ghost", "hover:bg-subtle"],
      ["destructive", "bg-danger-fill"],
      ["danger-ghost", "text-danger"],
      ["link", "hover:underline"],
    ] as const)("variant %s has its class", (variant, cls) => {
      render(<Button variant={variant}>V</Button>);
      expect(screen.getByRole("button")).toHaveClass(cls);
    });

    it.each([
      ["sm", "h-8"],
      ["md", "h-10"],
      ["lg", "h-12"],
      ["icon", "w-10"],
      ["icon-sm", "w-8"],
    ] as const)("size %s has its class", (size, cls) => {
      render(<Button size={size}>S</Button>);
      expect(screen.getByRole("button")).toHaveClass(cls);
    });

    it("renders brand and md by default", () => {
      render(<Button>D</Button>);
      expect(screen.getByRole("button")).toHaveClass("bg-accent", "h-10");
    });

    it("gives legacy aliases the classes of their targets", () => {
      const cls = (v?: string, s?: string) => {
        const { unmount } = render(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          <Button variant={v as any} size={s as any}>
            A
          </Button>,
        );
        const c = screen.getByRole("button").className;
        unmount();
        return c;
      };
      expect(cls("default", "default")).toBe(cls("brand", "md"));
      expect(cls("secondary")).toBe(cls("outline"));
      expect(cls(undefined, "xs")).toBe(cls(undefined, "sm"));
    });

    it("shows a focus outline and a hit area on small sizes", () => {
      render(<Button size="sm">F</Button>);
      const el = screen.getByRole("button");
      expect(el).toHaveClass("focus-visible:outline-focus");
      expect(el).toHaveClass("before:-inset-1.5");
    });

    it("block makes the button full width", () => {
      render(<Button block>B</Button>);
      expect(screen.getByRole("button")).toHaveClass("w-full");
    });

    it("is not draggable", () => {
      render(<Button>X</Button>);
      expect(screen.getByRole("button")).toHaveAttribute("draggable", "false");
    });
  });

  describe("loading", () => {
    it("disables, marks busy, shows a spinner and keeps the label", () => {
      const { container } = render(<Button loading>Save</Button>);
      const el = screen.getByRole("button", { name: "Save" });
      expect(el).toBeDisabled();
      expect(el).toHaveAttribute("aria-busy", "true");
      expect(container.querySelector("svg.animate-spin")).toBeInTheDocument();
    });

    it("uses aria-disabled with asChild", () => {
      render(
        <Button asChild loading>
          <Link href="/">Go</Link>
        </Button>,
      );
      const el = screen.getByRole("link", { name: "Go" });
      expect(el).toHaveAttribute("aria-disabled", "true");
      expect(el).toHaveAttribute("aria-busy", "true");
      expect(el).not.toHaveAttribute("disabled");
    });
  });

  it("renders a link as <a> with asChild", () => {
    render(
      <Button asChild>
        <Link href="/x">Go</Link>
      </Button>,
    );
    expect(screen.getByRole("link")).toHaveAttribute("href", "/x");
  });
});
