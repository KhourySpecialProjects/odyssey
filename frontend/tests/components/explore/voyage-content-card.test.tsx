import { render, screen, within } from "@testing-library/react";
import { VoyageContentCard } from "@/components/explore/voyage-content-card";
import type { Voyage } from "@/types";

const main = (id: number, order: number, name: string) => ({
  id,
  isMainPath: true,
  branchType: "required",
  nodeType: "droplet",
  orderIndex: order,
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
  voyage_nodes: [
    main(1, 0, "Alpha"),
    main(2, 1, "Beta"),
    main(3, 2, "Gamma"),
    {
      id: 4,
      isMainPath: false,
      branchType: "required",
      nodeType: "droplet",
      orderIndex: 0,
      label: "Side",
      parentNode: { id: 1 },
      droplet: {
        id: 40,
        name: "Side",
        slug: "side",
        status: "published",
        focusArea: "personal",
      },
    },
  ],
} as unknown as Voyage;

const renderCard = (done: number[] = []) =>
  render(
    <ul>
      <VoyageContentCard voyage={voyage} completedNodeIds={new Set(done)} />
    </ul>,
  );

describe("VoyageContentCard", () => {
  it("shows the kind, link and a one-line description", () => {
    renderCard();
    expect(screen.getByText("Voyage")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Data Voyage" })).toHaveAttribute(
      "href",
      "/v/data-voyage",
    );
    expect(screen.getByText("A path through data.")).toHaveClass(
      "line-clamp-1",
    );
    expect(screen.getAllByTestId("focus-dot")).toHaveLength(2);
  });

  it("shows the stats line", () => {
    renderCard();
    expect(
      screen.getByText("3 islands · 1 branch · 4 droplets"),
    ).toBeInTheDocument();
  });

  it("lists the main path with one item per island and no current marker before starting", () => {
    renderCard();
    const list = screen.getByRole("list", { name: "Main path of Data Voyage" });
    expect(within(list).getAllByTestId("island")).toHaveLength(3);
    expect(list.querySelector("[aria-current]")).toBeNull();
    expect(screen.queryByText(/You are here:/)).not.toBeInTheDocument();
  });

  it("marks finished islands and the current one once started", () => {
    renderCard([1, 4]);
    const items = screen.getAllByTestId("island");
    expect(items[0]).toHaveAttribute("data-done", "true");
    expect(items[0]).toHaveTextContent("Island 1: Alpha, completed");
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[1]).toHaveTextContent("Island 2: Beta, you are here");
    expect(items[2]).not.toHaveAttribute("aria-current");
  });

  it("shows progress and 'You are here' once started", () => {
    renderCard([1, 4]);
    expect(screen.getByText("1 of 3 islands done")).toBeInTheDocument();
    expect(screen.getByText("You are here: Beta")).toBeInTheDocument();
  });
});
