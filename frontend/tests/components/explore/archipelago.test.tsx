import { render, screen } from "@testing-library/react";
import {
  Archipelago,
  dropletStops,
  type ChainStop,
} from "@/components/explore/archipelago";

const drop = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  focusArea: "technical" as const,
  type: "skill" as const,
  ...over,
});
const many = (n: number) => Array.from({ length: n }, (_, i) => drop(i + 1));
const draw = (
  droplets: ReturnType<typeof many>,
  { emblemUrls = {}, finished = [] as number[], started = false } = {},
) =>
  render(
    <Archipelago
      slug="intro"
      toneClass="cov-technical-skill"
      started={started}
      stops={dropletStops(droplets, emblemUrls, new Set(finished))}
    />,
  );

describe("Archipelago", () => {
  it("draws min(n, 5) islands and a '+N' chip", () => {
    draw(many(8));
    expect(screen.getAllByTestId("archipelago-island")).toHaveLength(5);
    expect(screen.getByText("+3")).toBeInTheDocument();
  });

  it("shows no chip for five or fewer droplets", () => {
    draw(many(3));
    expect(screen.getAllByTestId("archipelago-island")).toHaveLength(3);
    expect(screen.queryByTestId("archipelago-more")).not.toBeInTheDocument();
  });

  it("dresses every island in its own droplet's tone", () => {
    const stops: ChainStop[] = dropletStops([
      drop(1),
      drop(2, { focusArea: "personal", type: "knowledge" }),
    ]);
    render(
      <Archipelago slug="x" stops={stops} toneClass="cov-technical-skill" />,
    );
    const tones = screen
      .getAllByTestId("archipelago-island")
      .map((g) => g.getAttribute("data-tone"));
    expect(tones).toEqual(["technical-skill", "personal-knowledge"]);
  });

  it("masks the picked badge emblem from its data URL, else the focus icon", () => {
    const url = "data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E";
    const { container } = draw(many(2), { emblemUrls: { 1: url } });
    expect(screen.getByTestId("archipelago-emblem")).toHaveAttribute(
      "mask",
      expect.stringContaining("url(#"),
    );
    expect(container.querySelector("mask image")).toHaveAttribute("href", url);
    expect(screen.getAllByTestId("archipelago-focus-icon")).toHaveLength(1);
  });

  it("flags finished islands, rings the first open one and parks the boat before it", () => {
    draw(many(3), { finished: [1], started: true });
    expect(screen.getAllByTestId("archipelago-flag")).toHaveLength(1);
    expect(screen.getAllByTestId("archipelago-here")).toHaveLength(1);
    expect(screen.getAllByTestId("archipelago-boat")).toHaveLength(1);
    const segs = screen.getAllByTestId("archipelago-route");
    expect(segs.map((s) => s.getAttribute("data-done"))).toEqual([
      "false",
      "false",
    ]);
    expect(screen.getByTestId("card-cover")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("makes a segment solid when its next island is done", () => {
    draw(many(3), { finished: [1, 2], started: true });
    expect(
      screen
        .getAllByTestId("archipelago-route")
        .map((s) => s.getAttribute("data-done")),
    ).toEqual(["true", "false"]);
  });

  it("draws no boat and no ring before the playlist is started", () => {
    draw(many(3));
    expect(screen.queryByTestId("archipelago-boat")).not.toBeInTheDocument();
    expect(screen.queryByTestId("archipelago-here")).not.toBeInTheDocument();
  });
});
