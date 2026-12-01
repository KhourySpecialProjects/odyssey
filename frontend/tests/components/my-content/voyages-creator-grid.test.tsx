import { render, screen } from "@testing-library/react";
import { VoyagesCreatorGrid } from "@/components/my-content/voyages-creator-grid";
import type { Voyage } from "@/types";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/my-content",
  useSearchParams: () => new URLSearchParams("tab=voyages"),
}));

jest.mock("@/components/voyages/voyage-card", () => ({
  VoyageCard: ({ voyage, href }: any) => <a href={href}>{voyage.name}</a>,
}));

describe("VoyagesCreatorGrid", () => {
  beforeEach(() => jest.clearAllMocks());

  it("links each voyage row to its draft screen", () => {
    render(
      <VoyagesCreatorGrid
        voyages={[
          { id: 1, name: "Trip", slug: "trip", status: "published" } as Voyage,
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Trip" })).toHaveAttribute(
      "href",
      "/draft/v/trip",
    );
  });
});
