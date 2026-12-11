import { render, screen, fireEvent } from "@testing-library/react";
import { MyContentToolbar } from "@/components/my-content/my-content-toolbar";

const push = jest.fn();
let search = "tab=droplets";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/my-content",
  useSearchParams: () => new URLSearchParams(search),
}));
jest.mock("nuqs", () => ({ useQueryState: () => ["", jest.fn()] }));
jest.mock("@/components/explore/sort", () => ({ Sort: () => null }));
jest.mock("@/components/explore/filter", () => ({ Filter: () => null }));

describe("MyContentToolbar status control", () => {
  beforeEach(() => {
    push.mockClear();
    search = "tab=droplets";
  });

  it("has the six segments, All pressed by default", () => {
    render(<MyContentToolbar tab="droplets" />);
    const group = screen.getByRole("group", { name: "Filter by status" });
    expect(
      Array.from(group.querySelectorAll("button")).map((b) => b.textContent),
    ).toEqual([
      "All",
      "Draft",
      "In review",
      "Changes requested",
      "Live copy",
      "Published",
    ]);
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("presses the segment named in the URL", () => {
    search = "tab=droplets&status=review";
    render(<MyContentToolbar tab="droplets" />);
    expect(screen.getByRole("button", { name: "In review" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it.each([
    ["Draft", "draft"],
    ["In review", "review"],
    ["Changes requested", "changes"],
    ["Live copy", "live"],
    ["Published", "published"],
  ])("%s writes status=%s to the URL", (label, value) => {
    render(<MyContentToolbar tab="droplets" />);
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(push).toHaveBeenCalledWith(
      `/my-content?tab=droplets&status=${value}`,
    );
  });

  it("All removes the status param", () => {
    search = "tab=droplets&status=draft";
    render(<MyContentToolbar tab="droplets" />);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(push).toHaveBeenCalledWith("/my-content?tab=droplets");
  });

  it("keeps the other filters behind one More filters button", () => {
    render(<MyContentToolbar tab="droplets" />);
    expect(
      screen.getByRole("button", { name: /More filters/ }),
    ).toBeInTheDocument();
  });
});
