import { render } from "@testing-library/react";
import { BlockListClient } from "@/components/draft/lesson/block_list_client";
import type { Block } from "@/types";

jest.mock("@/components/draft/lesson/block_tile", () => ({
  __esModule: true,
  default: ({ block, index }: { block: Block; index: number }) => (
    <div data-testid="tile">{`${block.__component}:${index}`}</div>
  ),
}));

const noop = () => () => {};

describe("BlockListClient keys (ODY-754)", () => {
  let errorSpy: jest.SpyInstance;
  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => errorSpy.mockRestore());

  const render_ = (blocks: Block[]) =>
    render(
      <BlockListClient
        blocks={blocks}
        setBlock={noop}
        deleteBlock={noop}
        onMoveBlock={() => {}}
      />,
    );

  it("does not warn when blocks of different types share an id", () => {
    render_([
      { __component: "droplets.generic", content: "a", id: 1 },
      { __component: "droplets.video", url: "u", id: 1 },
      { __component: "droplets.expandable", title: "t", content: "c", id: 1 },
    ]);
    const warned = errorSpy.mock.calls.some((c) =>
      String(c[0]).includes("same key"),
    );
    expect(warned).toBe(false);
  });

  it("does not warn for unsaved blocks without an id", () => {
    render_([
      { __component: "droplets.generic", content: "a" },
      { __component: "droplets.generic", content: "b" },
    ]);
    expect(
      errorSpy.mock.calls.some((c) => String(c[0]).includes("same key")),
    ).toBe(false);
  });

  it("keeps a block's DOM node when the list is reordered", () => {
    const a: Block = { __component: "droplets.generic", content: "a", id: 1 };
    const b: Block = { __component: "droplets.video", url: "u", id: 1 };
    const { container, rerender } = render_([a, b]);
    const before = container.querySelector("[data-block-id]");
    rerender(
      <BlockListClient
        blocks={[b, a]}
        setBlock={noop}
        deleteBlock={noop}
        onMoveBlock={() => {}}
      />,
    );
    const nodes = container.querySelectorAll("[data-block-id]");
    expect(nodes[1]).toBe(before);
  });
});
