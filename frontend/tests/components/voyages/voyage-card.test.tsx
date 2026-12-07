import { render, screen } from "@testing-library/react";
import { VoyageCard } from "@/components/voyages/voyage-card";
import type { Voyage } from "@/types";

jest.mock("@/lib/requests/voyage", () => ({ archiveVoyage: jest.fn() }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const voyage = { id: 1, name: "Trip", slug: "trip" } as Voyage;

describe("VoyageCard", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    {
      name: "defaults to the public page",
      href: undefined,
      expected: "/v/trip",
    },
    {
      name: "uses the href override",
      href: "/draft/v/trip",
      expected: "/draft/v/trip",
    },
  ])("$name", ({ href, expected }) => {
    render(<VoyageCard voyage={voyage} href={href} />);
    expect(screen.getByRole("link", { name: /Trip/ })).toHaveAttribute(
      "href",
      expected,
    );
  });
});
