import { render } from "@testing-library/react";
import { CoverArt } from "@/components/explore/cover-art";
import { HeroCard } from "@/components/home/hero-card";

jest.mock("@/components/explore/cover-art", () => ({
  CoverArt: jest.fn(() => null),
}));

describe("HeroCard droplet cover", () => {
  it("passes CoverArt a 0-1 progress ratio, whole chart", () => {
    render(
      <HeroCard
        hero={{
          kind: "droplet",
          href: "/d/git/branching",
          droplet: {
            id: 7,
            name: "Git",
            slug: "git",
            type: "skill",
            focusArea: "technical",
          } as never,
          target: {
            kind: "resume",
            label: "Resume lesson 2",
            caption: "Branching",
            completed: 1,
            total: 8,
            lesson: {
              id: 2,
              slug: "branching",
              name: "Branching",
              orderIndex: 1,
            },
          },
        }}
      />,
    );

    const props = jest.mocked(CoverArt).mock.calls[0][0];
    expect(props).toEqual(
      expect.objectContaining({
        progress: { enrolled: true, complete: false, pct: 0.125 },
        fit: "meet",
      }),
    );
  });
});
