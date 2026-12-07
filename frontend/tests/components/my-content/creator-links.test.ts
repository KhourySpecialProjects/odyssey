import {
  dropletDraftHrefs,
  voyageDraftHref,
} from "@/components/my-content/creator-links";
import type { Droplet, Voyage } from "@/types";

const droplet = (overrides: Partial<Droplet>) =>
  ({
    id: 1,
    slug: "a",
    status: "published",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  }) as Droplet;

describe("dropletDraftHrefs", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    {
      name: "draft droplet opens its draft",
      droplets: [droplet({ id: 1, slug: "a", status: "draft" })],
      expected: { 1: "/draft/d/a" },
    },
    {
      name: "edit-status droplet opens its draft",
      droplets: [droplet({ id: 1, slug: "a", status: "edit" })],
      expected: { 1: "/draft/d/a" },
    },
    {
      name: "published with an edit copy opens the copy",
      droplets: [
        droplet({ id: 1, slug: "a" }),
        droplet({
          id: 2,
          slug: "a-edit",
          status: "draft",
          originalDropletId: 1,
        }),
      ],
      expected: { 1: "/draft/d/a-edit", 2: "/draft/d/a-edit" },
    },
    {
      name: "published with two copies opens the latest",
      droplets: [
        droplet({ id: 1, slug: "a" }),
        droplet({
          id: 2,
          slug: "old",
          status: "draft",
          originalDropletId: 1,
          updatedAt: "2026-02-01T00:00:00.000Z",
        }),
        droplet({
          id: 3,
          slug: "new",
          status: "edit",
          originalDropletId: 1,
          updatedAt: "2026-03-01T00:00:00.000Z",
        }),
      ],
      expected: { 1: "/draft/d/new" },
    },
    {
      name: "published without a copy opens the public page",
      droplets: [
        droplet({ id: 1, slug: "a" }),
        droplet({ id: 2, slug: "b", originalDropletId: 1 }),
      ],
      expected: { 1: "/d/a", 2: "/d/b" },
    },
  ])("$name", ({ droplets, expected }) => {
    const hrefs = dropletDraftHrefs(droplets);
    Object.entries(expected).forEach(([id, href]) =>
      expect(hrefs.get(Number(id))).toBe(href),
    );
  });
});

describe("voyageDraftHref", () => {
  it.each(["draft", "published"])(
    "links a %s voyage to its draft",
    (status) => {
      expect(voyageDraftHref({ slug: "v1", status } as Voyage)).toBe(
        "/draft/v/v1",
      );
    },
  );
});
