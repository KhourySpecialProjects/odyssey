import { render, screen } from "@testing-library/react";
import { AppSidebarFrame } from "@/components/app-sidebar/app-sidebar-frame";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";

let mockCookie: string | undefined;
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (mockCookie ? { value: mockCookie } : undefined),
  }),
}));
jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/auth/current-user-id", () => ({
  getAuthorizedUserId: jest.fn(),
}));
jest.mock("@/lib/requests/feed", () => ({
  getUnreadAnnouncementCount: jest.fn(),
}));
jest.mock("@/components/app-sidebar/app-sidebar-shell", () => ({
  AppSidebarShell: (props: {
    userId: number;
    defaultCollapsed: boolean;
    children: React.ReactNode;
  }) => (
    <div
      data-testid="shell"
      data-user={props.userId}
      data-collapsed={String(props.defaultCollapsed)}
    >
      {props.children}
    </div>
  ),
}));

const renderFrame = async () =>
  render(await AppSidebarFrame({ children: <main>page</main> }));

beforeEach(() => {
  jest.clearAllMocks();
  mockCookie = undefined;
  jest
    .mocked(getCurrentUser)
    .mockResolvedValue({ email: "a@northeastern.edu" } as never);
  jest.mocked(getAuthorizedUserId).mockResolvedValue(7);
});

it.each([
  [
    "signed out",
    () => jest.mocked(getCurrentUser).mockResolvedValue(undefined),
  ],
  [
    "without an account",
    () => jest.mocked(getAuthorizedUserId).mockResolvedValue(undefined),
  ],
])("shows the page alone when %s", async (_, arrange) => {
  arrange();
  await renderFrame();
  expect(screen.getByRole("main")).toHaveTextContent("page");
  expect(screen.queryByTestId("shell")).not.toBeInTheDocument();
});

it.each([
  [undefined, "false"],
  ["expanded", "false"],
  ["collapsed", "true"],
])("with the cookie %s, starts collapsed: %s", async (cookie, collapsed) => {
  mockCookie = cookie;
  await renderFrame();
  const shell = screen.getByTestId("shell");
  expect(shell).toHaveAttribute("data-collapsed", collapsed);
  expect(shell).toHaveAttribute("data-user", "7");
  expect(shell).toContainElement(screen.getByRole("main"));
});
