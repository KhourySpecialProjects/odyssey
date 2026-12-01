import { render, screen } from "@testing-library/react";
import { CreateActions } from "@/components/my-content/create-actions";

describe("CreateActions", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    {
      name: "creator",
      flags: {
        showPlaylists: true,
        showVoyages: false,
        canCreateDroplets: true,
      },
      links: [
        ["New playlist", "/new/playlist"],
        ["New droplet", "/new/droplet"],
      ],
    },
    {
      name: "faculty",
      flags: {
        showPlaylists: false,
        showVoyages: true,
        canCreateDroplets: false,
      },
      links: [["New voyage", "/new/voyage"]],
    },
    {
      name: "admin",
      flags: {
        showPlaylists: true,
        showVoyages: true,
        canCreateDroplets: true,
      },
      links: [
        ["New playlist", "/new/playlist"],
        ["New voyage", "/new/voyage"],
        ["New droplet", "/new/droplet"],
      ],
    },
    {
      name: "nobody",
      flags: {
        showPlaylists: false,
        showVoyages: false,
        canCreateDroplets: false,
      },
      links: [],
    },
  ])("renders the right links for $name", ({ flags, links }) => {
    render(<CreateActions {...flags} />);
    const rendered = screen.queryAllByRole("link");
    expect(
      rendered.map((l) => [l.textContent, l.getAttribute("href")]),
    ).toEqual(links);
  });
});
