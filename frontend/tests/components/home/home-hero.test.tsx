import { render, screen } from "@testing-library/react";
import { HomeHero } from "@/components/home/home-hero";
import { getHomeHero } from "@/lib/home/get-home-hero";

jest.mock("@/lib/home/get-home-hero", () => ({ getHomeHero: jest.fn() }));
jest.mock("@/components/home/hero-card", () => ({
  HeroCard: ({ hero }: { hero: { kind: string } }) => <p>hero {hero.kind}</p>,
}));

describe("HomeHero", () => {
  it("renders the card for the student's hero", async () => {
    jest.mocked(getHomeHero).mockResolvedValue({ kind: "droplet" } as never);

    render(await HomeHero({ userId: 5 }));

    expect(getHomeHero).toHaveBeenCalledWith(5);
    expect(screen.getByText("hero droplet")).toBeInTheDocument();
  });

  it("renders nothing without a hero", async () => {
    jest.mocked(getHomeHero).mockResolvedValue(null);

    const { container } = render((await HomeHero({ userId: 5 })) ?? <></>);

    expect(container).toBeEmptyDOMElement();
  });
});
