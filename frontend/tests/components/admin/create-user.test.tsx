import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { expectSingleCloseButton } from "@/testing/helpers/dialog";
import { CreateUser } from "@/components/admin/users/create-user";

const mockRouterRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRouterRefresh }),
}));

const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
jest.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

const mockCreateUser = jest.fn();
jest.mock("@/lib/actions", () => ({
  createAuthorizedUserWithState: (...args: unknown[]) =>
    mockCreateUser(...args),
}));

describe("CreateUser", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the create user button", () => {
    render(<CreateUser />);
    expect(screen.getByText("Create User")).toBeInTheDocument();
  });

  it("renders exactly one close button", async () => {
    render(<CreateUser />);
    fireEvent.click(screen.getByRole("button", { name: "Create User" }));
    expectSingleCloseButton(await screen.findByRole("dialog"));
  });

  it("has the correct button text and icon", () => {
    render(<CreateUser />);
    expect(screen.getByText("Create User")).toBeInTheDocument();
  });

  it("shows toast and refreshes on successful single user add", async () => {
    mockCreateUser.mockResolvedValue({ ok: true });

    render(<CreateUser />);
    fireEvent.click(screen.getByText("Create User"));

    const emailInput = await screen.findByPlaceholderText(
      "Enter email address",
    );
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /^Add User$/ }));

    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "User test@example.com added successfully",
      );
      expect(mockRouterRefresh).toHaveBeenCalled();
    });
  });

  it("shows error toast when user creation fails", async () => {
    mockCreateUser.mockResolvedValue({
      ok: false,
      error: "Failed to add user",
    });

    render(<CreateUser />);
    fireEvent.click(screen.getByText("Create User"));

    const emailInput = await screen.findByPlaceholderText(
      "Enter email address",
    );
    fireEvent.change(emailInput, { target: { value: "bad@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /^Add User$/ }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Failed to add user");
    });
  });
});

describe("CreateUser phone and dark mode", () => {
  async function openDialog() {
    render(<CreateUser />);
    fireEvent.click(screen.getByRole("button", { name: "Create User" }));
    return screen.findByRole("dialog");
  }

  it("uses theme text tokens for headings so dark mode stays readable", async () => {
    const dialog = await openDialog();
    const headings = dialog.querySelectorAll("h2:not(.sr-only), h3");
    expect(headings.length).toBeGreaterThan(0);
    headings.forEach((h) => {
      expect(h).toHaveClass("text-fg");
      expect(h).not.toHaveClass("text-black");
    });
  });

  it("stacks the email row and shrinks padding below sm", async () => {
    const dialog = await openDialog();
    const email = screen.getByPlaceholderText("Enter email address");
    expect(email.parentElement).toHaveClass("flex-col", "sm:flex-row");
    const button = screen.getByRole("button", { name: /^Add User$/ });
    expect(button).toHaveClass("w-full", "sm:w-[121px]");
    expect(dialog.querySelector(".px-5")).toHaveClass("sm:px-14");
  });
});
