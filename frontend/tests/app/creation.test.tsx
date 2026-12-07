import { render, screen } from "@testing-library/react";
import Loading from "@/app/(creation)/new/droplet/loading";

describe("Droplet Creation Pages", () => {
  describe("Loading Component", () => {
    it("renders loading spinner", () => {
      render(<Loading />);
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveClass("animate-spin");
    });
  });
});
