import { Badge } from "@/components/ui/badge";
import { render, screen } from "@testing-library/react";

describe("Badge", () => {
  it("renders a span", () => {
    render(<Badge>Test</Badge>);
    expect(screen.getByText("Test").tagName).toBe("SPAN");
  });

  it.each([
    ["review", "bg-info-soft", "border-info-border", "text-info"],
    ["changes", "bg-warning-soft", "border-warning-border", "text-warning"],
    ["published", "bg-success-soft", "border-success-border", "text-success"],
    ["overdue", "bg-danger-soft", "border-danger-border", "text-danger"],
    ["neutral", "bg-subtle", "border", "text-muted"],
    ["live", "bg-transparent", "border-dashed", "text-info"],
  ] as const)("status tone %s uses its tokens", (tone, bg, border, text) => {
    render(
      <Badge variant="status" tone={tone}>
        Label
      </Badge>,
    );
    const el = screen.getByText("Label");
    expect(el).toHaveClass(bg, border, text, "h-6", "rounded-full");
  });

  it.each(["personal", "professional", "technical"] as const)(
    "focus area %s draws a hidden dot",
    (area) => {
      const { container } = render(
        <Badge variant="focus" area={area}>
          Area
        </Badge>,
      );
      const dot = container.querySelector("[aria-hidden='true']");
      expect(dot).toHaveClass(`bg-fa-${area}`, "size-2");
      expect(screen.getByText("Area")).toHaveClass("text-muted");
    },
  );

  it("tag is a 6px chip", () => {
    render(<Badge variant="tag">Tag</Badge>);
    expect(screen.getByText("Tag")).toHaveClass(
      "rounded-md",
      "border",
      "text-muted",
    );
  });

  it("restyles the default variant with accent tokens", () => {
    render(<Badge>Test</Badge>);
    expect(screen.getByText("Test")).toHaveClass("bg-accent", "text-on-accent");
  });

  it("secondary no longer needs a dark patch", () => {
    render(<Badge variant="secondary">Test</Badge>);
    const el = screen.getByText("Test");
    expect(el).toHaveClass("bg-subtle", "text-fg");
    expect(el.className).not.toContain("dark:");
  });

  it("destructive uses danger-fill", () => {
    render(<Badge variant="destructive">Test</Badge>);
    expect(screen.getByText("Test")).toHaveClass("bg-danger-fill");
  });

  it("outline uses border and text-fg", () => {
    render(<Badge variant="outline">Test</Badge>);
    expect(screen.getByText("Test")).toHaveClass("border", "text-fg");
  });

  it("is not focusable-styled and merges className", () => {
    render(<Badge className="test-class">Test</Badge>);
    const el = screen.getByText("Test");
    expect(el).toHaveClass("test-class");
    expect(el.className).not.toContain("focus:");
  });
});

describe("Badge font size", () => {
  it("keeps a font-size class next to the colour after cn()", () => {
    render(
      <>
        <Badge variant="status" tone="review">
          S
        </Badge>
        <Badge variant="tag">T</Badge>
        <Badge variant="focus" area="personal">
          F
        </Badge>
      </>,
    );
    for (const name of ["S", "T", "F"]) {
      expect(screen.getByText(name)).toHaveClass("text-xs");
    }
  });
});
