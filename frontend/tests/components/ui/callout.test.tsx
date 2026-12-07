import { Callout } from "@/components/ui/callout";
import { render, screen } from "@testing-library/react";

describe("Callout", () => {
  it("renders title and children with the given role", () => {
    render(
      <Callout tone="info" icon={<i />} title="Heads up" role="note">
        Body text
      </Callout>,
    );
    expect(screen.getByRole("note")).toHaveTextContent("Heads up");
    expect(screen.getByText("Body text")).toBeInTheDocument();
  });

  it.each([
    ["info", "bg-info-soft"],
    ["warning", "bg-warning-soft"],
  ] as const)("tone %s uses %s", (tone, cls) => {
    render(<Callout tone={tone} icon={<i />} title="T" role="status" />);
    expect(screen.getByRole("status")).toHaveClass(cls);
  });
});
