import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateActions } from "@/components/my-content/create-actions";

const replace = jest.fn();
let search = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace }),
  usePathname: () => "/my-content",
  useSearchParams: () => new URLSearchParams(search),
}));
jest.mock("@/lib/requests/droplet", () => ({ createDroplet: jest.fn() }));

const flags = (overrides = {}) => ({
  showPlaylists: false,
  showVoyages: false,
  canCreateDroplets: false,
  ...overrides,
});

describe("CreateActions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    search = "";
  });

  it.each([
    {
      name: "creator",
      props: flags({ showPlaylists: true, canCreateDroplets: true }),
      links: [["New playlist", "/new/playlist"]],
      droplet: true,
    },
    {
      name: "faculty",
      props: flags({ showVoyages: true }),
      links: [["New voyage", "/new/voyage"]],
      droplet: false,
    },
    {
      name: "admin",
      props: flags({
        showPlaylists: true,
        showVoyages: true,
        canCreateDroplets: true,
      }),
      links: [
        ["New playlist", "/new/playlist"],
        ["New voyage", "/new/voyage"],
      ],
      droplet: true,
    },
    { name: "nobody", props: flags(), links: [], droplet: false },
  ])("renders the right actions for $name", ({ props, links, droplet }) => {
    render(<CreateActions {...props} />);
    expect(
      screen
        .queryAllByRole("link")
        .map((l) => [l.textContent, l.getAttribute("href")]),
    ).toEqual(links);
    expect(!!screen.queryByRole("button", { name: "New droplet" })).toBe(
      droplet,
    );
  });

  it("opens the dialog from the New droplet button and returns focus on close", async () => {
    render(<CreateActions {...flags({ canCreateDroplets: true })} />);
    const button = screen.getByRole("button", { name: "New droplet" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(
      await screen.findByRole("dialog", { name: "New droplet" }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("opens on load with ?new=droplet and removes it on close", async () => {
    search = "tab=droplets&new=droplet";
    render(<CreateActions {...flags({ canCreateDroplets: true })} />);
    expect(
      await screen.findByRole("dialog", { name: "New droplet" }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(replace).toHaveBeenCalledWith("/my-content?tab=droplets");
  });

  it("never renders the dialog when droplets can't be created", () => {
    search = "new=droplet";
    render(<CreateActions {...flags({ showVoyages: true })} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
