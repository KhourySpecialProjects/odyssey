import { render, screen, within } from "@testing-library/react";
import {
  VoyageTreeMap,
  type TreeNode,
} from "@/components/voyages/voyage-tree-map";
import { voyageStats } from "@/lib/voyage-stats";
import { branchNode, mainNode } from "../mocks/voyage-nodes";

const LONG = "A very long island name that used to be cut off with an ellipsis";

/** Flat TreeNode from a VoyageNode, like the voyage page does. */
const tree = (
  over: Partial<TreeNode> & Pick<TreeNode, "id" | "label">,
): TreeNode => ({
  isMainPath: true,
  branchType: "required",
  orderIndex: Number(over.id),
  nodeType: "playlist",
  status: "available",
  slug: `s-${over.id}`,
  ...over,
});
const islands = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    tree({ id: i + 1, label: `Island ${i + 1}` }),
  );

describe("VoyageTreeMap", () => {
  it("shows the helper's summary lines", () => {
    const vn = [mainNode({ id: 1 }), branchNode(1, { id: 2 })];
    const stats = voyageStats({ slug: "v", voyage_nodes: vn }, new Set());
    render(<VoyageTreeMap nodes={islands(1)} stats={stats} />);
    expect(
      screen.getByText("1 island · 1 branch · 3 droplets · 0 of 1 island done"),
    ).toBeInTheDocument();
  });

  it("puts You are here and a named Continue on the first island with progress", () => {
    const vn = [
      mainNode({ id: 1 }),
      mainNode({ id: 2 }),
      branchNode(2, { id: 3 }),
    ];
    const stats = voyageStats({ slug: "v", voyage_nodes: vn }, new Set([2]));
    render(<VoyageTreeMap nodes={islands(2)} stats={stats} showHere />);

    const items = screen
      .getAllByRole("listitem")
      .filter((li) => li.getAttribute("aria-current"));
    expect(items).toHaveLength(1);
    expect(within(items[0]).getByText("Island 2")).toBeInTheDocument();
    expect(within(items[0]).getByText("You are here")).toBeInTheDocument();
    expect(
      within(items[0]).getByRole("link", { name: "Continue: Droplet 3" }),
    ).toHaveAttribute("href", "/d/drop-3");
    expect(screen.getAllByText("You are here")).toHaveLength(1);
  });

  it("hides You are here when not enrolled", () => {
    const stats = voyageStats(
      { slug: "v", voyage_nodes: [mainNode({ id: 1 })] },
      new Set(),
    );
    render(<VoyageTreeMap nodes={islands(1)} stats={stats} />);
    expect(screen.queryByText("You are here")).not.toBeInTheDocument();
  });

  it("shows In progress only once a lesson is done", () => {
    const vn = [mainNode({ id: 1 }), mainNode({ id: 2 })];
    const none = voyageStats({ slug: "v", voyage_nodes: vn }, new Set());
    const { unmount } = render(
      <VoyageTreeMap nodes={islands(2)} stats={none} />,
    );
    expect(screen.queryByText("In progress")).not.toBeInTheDocument();
    unmount();

    const vn2 = [
      mainNode({ id: 1 }),
      branchNode(1, { id: 3 }),
      mainNode({ id: 2 }),
    ];
    const some = voyageStats({ slug: "v", voyage_nodes: vn2 }, new Set([1]));
    render(<VoyageTreeMap nodes={islands(2)} stats={some} />);
    expect(screen.getAllByText("In progress")).toHaveLength(1);
  });

  it("wraps island and branch names without truncating them", () => {
    const nodes = [
      tree({ id: 1, label: LONG }),
      tree({
        id: 2,
        label: LONG + " (branch)",
        isMainPath: false,
        parentId: 1,
      }),
    ];
    const { container } = render(<VoyageTreeMap nodes={nodes} />);
    expect(screen.getByText(LONG)).toBeInTheDocument();
    expect(screen.getByText(LONG + " (branch)")).toBeInTheDocument();
    expect(container.querySelector(".truncate, [title]")).toBeNull();
  });

  it.each([
    [6, false],
    [7, true],
  ])("with %i islands the edge fade is %s", (count, fades) => {
    const { container } = render(<VoyageTreeMap nodes={islands(count)} />);
    const wrapper = container.querySelector("ol")!.parentElement!;
    expect(wrapper.className.includes("mask-image")).toBe(fades);
    expect(wrapper).toHaveClass("sm:overflow-x-auto");
  });

  it("keeps columns at least 176px wide and stacks them on phones", () => {
    render(<VoyageTreeMap nodes={islands(2)} />);
    expect(screen.getByRole("list")).toHaveClass("flex-col", "sm:flex-row");
    for (const li of screen.getAllByRole("listitem")) {
      expect(li).toHaveClass("sm:min-w-[176px]");
    }
  });

  it("renders branches as rows with Optional tags and locked state", () => {
    const nodes = [
      tree({ id: 1, label: "Main" }),
      tree({
        id: 2,
        label: "Opt",
        isMainPath: false,
        parentId: 1,
        branchType: "optional",
      }),
      tree({
        id: 3,
        label: "Locked one",
        isMainPath: false,
        parentId: 1,
        status: "locked",
      }),
    ];
    render(<VoyageTreeMap nodes={nodes} />);
    expect(screen.getByText("Optional")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Locked" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Locked one/ }),
    ).not.toBeInTheDocument();
  });

  it("shows an empty state with no nodes", () => {
    render(<VoyageTreeMap nodes={[]} />);
    expect(
      screen.getByText("Your voyage map will appear here"),
    ).toBeInTheDocument();
  });
});
