import { render, screen } from "@testing-library/react";
import { VoyageContentCard } from "@/components/explore/voyage-content-card";
import { HeroCard } from "@/components/home/hero-card";
import type { HomeHero } from "@/lib/home/hero";
import { voyageStats } from "@/lib/voyage-stats";
import type { Voyage } from "@/types";

const node = (id: number, name: string) => ({
  id,
  isMainPath: true,
  branchType: "required",
  nodeType: "droplet",
  orderIndex: id,
  label: name,
  droplet: {
    id: id * 10,
    name,
    slug: name.toLowerCase(),
    status: "published",
    focusArea: "technical",
  },
});
const voyage = {
  id: 1,
  name: "Data Voyage",
  slug: "data-voyage",
  description: "A path through data.",
  status: "published",
  voyage_nodes: [node(1, "Alpha"), node(2, "Beta"), node(3, "Gamma")],
} as unknown as Voyage;

const stats = (done: number[]) => voyageStats(voyage, new Set(done));

const droplet = {
  id: 7,
  name: "Git Basics",
  slug: "git-basics",
  type: "skill",
  focusArea: "technical",
  description: "Learn git.",
} as never;

const heroes: Record<string, HomeHero> = {
  voyage: {
    kind: "voyage",
    voyage,
    stats: stats([1]),
    completedNodeIds: [1],
  },
  droplet: {
    kind: "droplet",
    droplet,
    href: "/d/git-basics/branching",
    target: {
      kind: "resume",
      label: "Resume lesson 2",
      caption: "Branching",
      completed: 1,
      total: 8,
      lesson: { id: 2, slug: "branching", name: "Branching", orderIndex: 1 },
    },
  },
  suggested: {
    kind: "suggested",
    voyage,
    stats: stats([]),
    matched: true,
  },
};

describe("HeroCard", () => {
  it.each([
    [
      "voyage",
      "Voyage in progress",
      "Data Voyage",
      "1 of 3 islands · next: Beta",
      "Continue voyage",
      "/d/beta",
      null,
    ],
    [
      "droplet",
      "Droplet in progress",
      "Git Basics",
      "1 of 8 lessons · next: Branching",
      "Resume lesson",
      "/d/git-basics/branching",
      "Browse voyages",
    ],
    [
      "suggested",
      "Suggested voyage",
      "Data Voyage",
      "3 islands · 3 droplets · picked from the focus areas you chose",
      "Start voyage",
      "/v/data-voyage",
      "Browse all voyages",
    ],
  ])(
    "renders the %s state",
    (kind, label, title, progress, primary, href, secondary) => {
      render(<HeroCard hero={heroes[kind]} />);

      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
      expect(screen.getByText(progress)).toBeInTheDocument();
      const link = screen.getByRole("link", { name: primary });
      expect(link).toHaveAttribute("href", href);
      if (secondary) {
        expect(screen.getByRole("link", { name: secondary })).toHaveAttribute(
          "href",
          "/explore?contentType=voyages",
        );
      } else {
        expect(screen.getAllByRole("link")).toHaveLength(1);
      }
    },
  );

  it("says popular on Odyssey when the pick matched nothing", () => {
    render(
      <HeroCard
        hero={{ ...(heroes.suggested as object), matched: false } as HomeHero}
      />,
    );
    expect(screen.getByText(/popular on Odyssey/)).toBeInTheDocument();
  });

  it("links a voyage with nothing left to continue to its page", () => {
    render(
      <HeroCard
        hero={{
          kind: "voyage",
          voyage,
          stats: stats([1, 2, 3]),
          completedNodeIds: [1, 2, 3],
        }}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Continue voyage" }),
    ).toHaveAttribute("href", "/v/data-voyage");
  });

  it.each([
    ["droplet hero", () => <HeroCard hero={heroes.droplet} />, "meet"],
    ["voyage hero", () => <HeroCard hero={heroes.voyage} />, "meet"],
    [
      "Explore voyage card",
      () => <VoyageContentCard voyage={voyage} />,
      "slice",
    ],
  ])("fits the %s cover as %s", (_name, ui, fit) => {
    const { container } = render(<ul>{ui()}</ul>);

    const svg = container.querySelector("svg[preserveAspectRatio]");
    expect(svg).toHaveAttribute("preserveAspectRatio", `xMidYMid ${fit}`);
  });
});
