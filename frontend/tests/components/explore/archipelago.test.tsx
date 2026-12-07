import { render, screen } from "@testing-library/react";
import { Archipelago } from "@/components/explore/archipelago";
import { layoutIslands } from "@/lib/archipelago-layout";

const drop = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  name: `Droplet ${id}`,
  focusArea: "technical",
  tags: [{ slug: "python", name: "Python" }],
  ...over,
});
const many = (n: number) => Array.from({ length: n }, (_, i) => drop(i + 1));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const draw = (droplets: any[], props = {}) =>
  render(<Archipelago slug="intro" droplets={droplets} {...props} />);

describe("Archipelago", () => {
  it("draws min(n, 5) islands and '+n more'", () => {
    draw(many(8));
    expect(screen.getAllByTestId("archipelago-island")).toHaveLength(5);
    expect(screen.getByText("+3 more")).toBeInTheDocument();
  });

  it("shows no '+n more' for five or fewer droplets", () => {
    draw(many(3));
    expect(screen.getAllByTestId("archipelago-island")).toHaveLength(3);
    expect(screen.queryByText(/more/)).not.toBeInTheDocument();
  });

  it("gives the same slug the same layout", () => {
    expect(layoutIslands("intro", 4)).toEqual(layoutIslands("intro", 4));
    expect(layoutIslands("intro", 4)).not.toEqual(layoutIslands("other", 4));
    const { x, y } = layoutIslands("intro", 5)[4];
    expect(x).toBeGreaterThan(320 * 0.7);
    expect(y).toBeGreaterThanOrEqual(112 * 0.56);
  });

  it("uses radius 13 above three islands and 16 otherwise", () => {
    expect(layoutIslands("a", 4)[0].r).toBe(13);
    expect(layoutIslands("a", 3)[0].r).toBe(16);
    expect(layoutIslands("a", 1)[0].x).toBe(160);
  });

  it("masks the picked badge emblem from its data URL", () => {
    const url = "data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E";
    draw(many(2), { emblemUrls: { 1: url } });
    const image = screen.getByTestId("archipelago-emblem");
    expect(image).toHaveAttribute("href", url);
    expect(image.closest("mask")).not.toBeNull();
    // The other island has no badge: focus-area icon fallback.
    expect(screen.getAllByTestId("archipelago-focus-icon")).toHaveLength(1);
  });

  it("falls back to the focus-area icon without a badge", () => {
    draw(many(2));
    expect(screen.queryByTestId("archipelago-emblem")).not.toBeInTheDocument();
    expect(screen.getAllByTestId("archipelago-focus-icon")).toHaveLength(2);
  });

  it("flags finished droplets, parks the boat at the next one and hides from assistive tech", () => {
    draw(many(3), { finishedIds: new Set([1]), nextId: 2 });
    expect(screen.getAllByTestId("archipelago-flag")).toHaveLength(1);
    expect(screen.getAllByTestId("archipelago-boat")).toHaveLength(1);
    expect(screen.getByTestId("card-cover")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("draws no boat before the playlist is started", () => {
    draw(many(3));
    expect(screen.queryByTestId("archipelago-boat")).not.toBeInTheDocument();
  });
});
