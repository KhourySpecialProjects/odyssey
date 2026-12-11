import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppSidebarShell } from "@/components/app-sidebar/app-sidebar-shell";
import { TooltipProvider } from "@/components/ui/tooltip";

let mockPath = "/explore";
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));

const shell = (defaultCollapsed = false) => (
  <TooltipProvider>
    <AppSidebarShell userId={7} defaultCollapsed={defaultCollapsed}>
      <main>page</main>
    </AppSidebarShell>
  </TooltipProvider>
);

const toggle = (name: "Collapse sidebar" | "Expand sidebar") =>
  screen.getByRole("button", { name });
const frame = () => screen.getByRole("main").parentElement!;

beforeEach(() => {
  jest.clearAllMocks();
  mockPath = "/explore";
  document.cookie = "app-sidebar=; max-age=0; path=/";
});

it.each(["/d/intro", "/d/intro/present", "/draft/d/intro"])(
  "leaves %s to its own sidebar",
  (path) => {
    mockPath = path;
    render(shell());
    expect(screen.getByRole("main")).toHaveTextContent("page");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(frame()).toHaveAttribute("data-app-sidebar", "hidden");
  },
);

it("opens expanded and pads the page by its width", () => {
  render(shell());
  const button = toggle("Collapse sidebar");
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(
    document.getElementById(button.getAttribute("aria-controls")!),
  ).toContainElement(screen.getByRole("navigation"));
  expect(frame()).toHaveClass("md:[--app-sidebar-w:260px]");
});

it("collapses to a rail, keeps focus, and remembers it", async () => {
  const user = userEvent.setup();
  render(shell());
  await user.click(toggle("Collapse sidebar"));

  expect(toggle("Expand sidebar")).toHaveAttribute("aria-expanded", "false");
  expect(toggle("Expand sidebar")).toHaveFocus();
  expect(screen.getByRole("link", { name: "My Droplets" })).toBeVisible();
  expect(frame()).toHaveClass("md:[--app-sidebar-w:4rem]");
  expect(document.cookie).toContain("app-sidebar=collapsed");

  await user.click(toggle("Expand sidebar"));
  expect(document.cookie).toContain("app-sidebar=expanded");
});

it("starts collapsed when the cookie says so", () => {
  render(shell(true));
  expect(frame()).toHaveAttribute("data-app-sidebar", "collapsed");
});

it("is a rail beside Admin and Settings without changing the choice", async () => {
  const user = userEvent.setup();
  mockPath = "/admin/users";
  const { rerender } = render(shell());
  await user.click(toggle("Expand sidebar"));
  expect(frame()).toHaveAttribute("data-app-sidebar", "expanded");
  expect(document.cookie).not.toContain("app-sidebar");

  mockPath = "/explore";
  rerender(shell());
  expect(frame()).toHaveAttribute("data-app-sidebar", "expanded");

  mockPath = "/settings";
  rerender(shell());
  expect(frame()).toHaveAttribute("data-app-sidebar", "collapsed");
});
