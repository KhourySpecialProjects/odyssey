import { render, screen } from "@testing-library/react";
import { EmptyState } from "@/components/ui/empty-state";

describe("EmptyState", () => {
  it("renders icon, title and message", () => {
    render(
      <EmptyState
        icon={<svg data-testid="icon" />}
        title="Nothing"
        message="Add one"
      />,
    );
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(screen.getByText("Nothing")).toBeInTheDocument();
    expect(screen.getByText("Add one")).toBeInTheDocument();
  });

  it("works without a message", () => {
    const { container } = render(<EmptyState icon={null} title="Nothing" />);
    expect(container.querySelectorAll("p")).toHaveLength(1);
  });

  it("renders the action", () => {
    render(
      <EmptyState
        icon={null}
        title="Nothing"
        action={<button>Reset filters</button>}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Reset filters" }),
    ).toBeInTheDocument();
  });

  it("uses tokens, not hex", () => {
    const { container } = render(
      <EmptyState icon={null} title="T" className="extra" />,
    );
    expect(container.firstChild).toHaveClass("border", "rounded-xl", "extra");
    expect(container.innerHTML).not.toContain("#");
  });
});
