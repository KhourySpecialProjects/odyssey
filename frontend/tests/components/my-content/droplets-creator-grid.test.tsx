import { render, screen } from "@testing-library/react";
import { DropletsCreatorGrid } from "@/components/my-content/droplets-creator-grid";
import type { Droplet } from "@/types";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/my-content",
  useSearchParams: () => new URLSearchParams("tab=droplets"),
}));

jest.mock("@/components/droplets/droplet-tile", () => ({
  DropletTile: ({ droplet, href }: any) => (
    <li>
      <a href={href}>{droplet.name}</a>
    </li>
  ),
}));

const droplet = (overrides: Partial<Droplet>) =>
  ({ status: "published", ...overrides }) as Droplet;

describe("DropletsCreatorGrid", () => {
  beforeEach(() => jest.clearAllMocks());

  it("passes the helper's href to each row", () => {
    render(
      <DropletsCreatorGrid
        droplets={[
          droplet({ id: 1, name: "Live", slug: "live" }),
          droplet({
            id: 2,
            name: "Live copy",
            slug: "live-edit",
            status: "draft",
            originalDropletId: 1,
          }),
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Live" })).toHaveAttribute(
      "href",
      "/draft/d/live-edit",
    );
    expect(screen.getByRole("link", { name: "Live copy" })).toHaveAttribute(
      "href",
      "/draft/d/live-edit",
    );
  });
});
