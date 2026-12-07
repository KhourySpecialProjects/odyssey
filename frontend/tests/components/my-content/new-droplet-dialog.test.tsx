import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewDropletDialog } from "@/components/my-content/new-droplet-dialog";
import { createDroplet, findDropletByName } from "@/lib/requests/droplet";

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));
jest.mock("@/lib/requests/droplet", () => ({
  createDroplet: jest.fn(),
  findDropletByName: jest.fn(),
}));

const mockCreate = createDroplet as jest.Mock;
const mockFind = findDropletByName as jest.Mock;

function setup(onOpenChange = jest.fn()) {
  render(<NewDropletDialog open onOpenChange={onOpenChange} />);
  return { onOpenChange };
}

const submit = () =>
  userEvent.click(screen.getByRole("button", { name: "Create draft" }));

describe("NewDropletDialog", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the title, a labelled name field and one option per type", async () => {
    setup();
    expect(
      await screen.findByRole("dialog", { name: "New droplet" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(
      screen.getByRole("radiogroup", { name: "Type" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Knowledge" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Skill" })).toBeInTheDocument();
    expect(
      screen.getByText(/comprehensive overview of a specific topic/),
    ).toBeInTheDocument();
  });

  it.each([
    {
      case: "an empty name",
      name: "",
      pickType: true,
      error: "Give the droplet a name of at least 2 characters.",
      field: "Name",
      focused: "Name",
    },
    {
      case: "a 1-character name",
      name: "A",
      pickType: true,
      error: "Give the droplet a name of at least 2 characters.",
      field: "Name",
      focused: "Name",
    },
    {
      case: "a missing type",
      name: "Valid name",
      pickType: false,
      error: "Choose a type.",
      field: "Type",
      focused: "Knowledge",
    },
  ])(
    "rejects $case without calling createDroplet",
    async ({ name, pickType, error, field, focused }) => {
      setup();
      if (name)
        await userEvent.type(await screen.findByLabelText("Name"), name);
      if (pickType)
        await userEvent.click(screen.getByRole("radio", { name: "Skill" }));
      await submit();

      expect(screen.getByText(error)).toBeInTheDocument();
      const target =
        field === "Name"
          ? screen.getByLabelText("Name")
          : screen.getByRole("radiogroup", { name: "Type" });
      expect(target).toHaveAttribute("aria-invalid", "true");
      expect(target).toHaveAccessibleDescription(error);
      expect(
        screen.getByRole(field === "Name" ? "textbox" : "radio", {
          name: focused,
        }),
      ).toHaveFocus();
      expect(mockCreate).not.toHaveBeenCalled();
    },
  );

  it("creates the droplet and opens its draft", async () => {
    mockCreate.mockResolvedValue({
      ok: true,
      error: null,
      data: { attributes: { slug: "my-droplet" } },
    });
    setup();
    await userEvent.type(await screen.findByLabelText("Name"), "  My droplet ");
    await userEvent.click(screen.getByRole("radio", { name: "Skill" }));
    await submit();

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/draft/d/my-droplet"),
    );
    expect(mockCreate).toHaveBeenCalledWith({
      name: "My droplet",
      type: "skill",
    });
  });

  const GENERIC =
    "A droplet with this name already exists. Choose another name.";
  it.each([
    {
      case: "published",
      found: { isDraft: false, slug: "taken-slug", authorName: null },
      message: "A published droplet with this name already exists.",
      href: "/d/taken-slug",
    },
    {
      case: "a draft with an author",
      found: { isDraft: true, slug: null, authorName: "Ada" },
      message:
        "A droplet with this name is in progress. Contact Ada to become a co-author.",
    },
    {
      case: "a draft without an author",
      found: { isDraft: true, slug: null, authorName: null },
      message:
        "A droplet with this name is in progress. Contact the author to become a co-author.",
    },
    { case: "no match", found: null, message: GENERIC },
    { case: "a failed lookup", reject: true, message: GENERIC },
  ])(
    "explains a taken name when $case and stays open",
    async ({ found, reject, message, href }) => {
      mockCreate.mockResolvedValue({
        ok: false,
        error: "This attribute must be unique (name)",
        data: null,
      });
      if (reject) mockFind.mockRejectedValue(new Error("boom"));
      else mockFind.mockResolvedValue(found);
      const { onOpenChange } = setup();
      await userEvent.type(await screen.findByLabelText("Name"), " Taken ");
      await userEvent.click(screen.getByRole("radio", { name: "Knowledge" }));
      await submit();

      const name = screen.getByLabelText("Name");
      await waitFor(() =>
        expect(name).toHaveAccessibleDescription(
          expect.stringContaining(message),
        ),
      );
      expect(mockFind).toHaveBeenCalledWith("Taken");
      const link = screen.queryByRole("link", { name: 'View "Taken"' });
      if (href) expect(link).toHaveAttribute("href", href);
      else expect(link).not.toBeInTheDocument();
      expect(push).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    },
  );

  it("shows any other failure in an alert", async () => {
    mockCreate.mockResolvedValue({
      ok: false,
      error: "Database Error: Failed to create droplet.",
      data: null,
    });
    setup();
    await userEvent.type(await screen.findByLabelText("Name"), "Fine name");
    await userEvent.click(screen.getByRole("radio", { name: "Knowledge" }));
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Database Error: Failed to create droplet.",
    );
  });

  it("disables the buttons and blocks closing while pending", async () => {
    mockCreate.mockReturnValue(new Promise(() => {}));
    const { onOpenChange } = setup();
    await userEvent.type(await screen.findByLabelText("Name"), "Slow one");
    await userEvent.click(screen.getByRole("radio", { name: "Knowledge" }));
    await submit();

    const button = await screen.findByRole("button", { name: "Creating…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("closes from Cancel", async () => {
    const { onOpenChange } = setup();
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
