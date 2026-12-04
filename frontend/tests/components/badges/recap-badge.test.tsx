import { render, screen } from "@testing-library/react";
import { RecapBadge } from "@/components/badges/recap-badge";
import { SAMPLE_BADGE_EMBLEMS } from "@/testing/mocks/badges";

const BADGE = { title: "Intro to SQL", emblemSvg: SAMPLE_BADGE_EMBLEMS[0] };

describe("RecapBadge (ODY-990)", () => {
  it("says 'You earned the <title> badge' once, with the large badge hidden from screen readers", () => {
    render(<RecapBadge badge={BADGE} />);

    expect(
      screen.getByText("You earned the Intro to SQL badge"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByTestId("recap-badge-art")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(
      screen.getByTestId("recap-badge-art").querySelector("[data-size]"),
    ).toHaveAttribute("data-size", "lg");
  });

  it("reveals the badge with a zoom-in that reduced motion turns off", () => {
    render(<RecapBadge badge={BADGE} reveal />);

    expect(screen.getByTestId("recap-badge-art")).toHaveClass(
      "animate-in",
      "zoom-in-50",
      "motion-reduce:animate-none",
    );
  });

  it("doesn't animate on later visits", () => {
    render(<RecapBadge badge={BADGE} />);

    expect(screen.getByTestId("recap-badge-art")).not.toHaveClass("animate-in");
  });
});
