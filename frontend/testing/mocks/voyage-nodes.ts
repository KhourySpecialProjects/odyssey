import type { VoyageNode } from "@/types";

let nextId = 1;

/** A published playlist island on the main path. Override anything. */
export function mainNode(overrides: Partial<VoyageNode> = {}): VoyageNode {
  const id = overrides.id ?? nextId++;
  return {
    id,
    isMainPath: true,
    branchType: "required",
    nodeType: "playlist",
    orderIndex: id,
    label: `Island ${id}`,
    playlist: {
      slug: `island-${id}`,
      name: `Playlist ${id}`,
      droplets: [{}, {}],
    },
    ...overrides,
  } as VoyageNode;
}

/** A branch of `parentId`: a published droplet. */
export function branchNode(
  parentId: number,
  overrides: Partial<VoyageNode> = {},
): VoyageNode {
  const id = overrides.id ?? nextId++;
  return {
    id,
    isMainPath: false,
    branchType: "required",
    nodeType: "droplet",
    orderIndex: id,
    label: `Branch ${id}`,
    parentNode: { id: parentId } as VoyageNode,
    droplet: { slug: `drop-${id}`, name: `Droplet ${id}`, status: "published" },
    ...overrides,
  } as VoyageNode;
}
