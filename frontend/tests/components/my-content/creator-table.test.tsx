import { render, screen, within, fireEvent } from "@testing-library/react";
import { CreatorTable } from "@/components/my-content/creator-table";
import type { Droplet, Playlist, Voyage } from "@/types";

const push = jest.fn();
let search = "tab=droplets";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/my-content",
  useSearchParams: () => new URLSearchParams(search),
}));

const droplet = (o: Partial<Droplet>) =>
  ({
    id: 1,
    name: "D",
    slug: "d",
    status: "draft",
    lessons: [],
    ...o,
  }) as Droplet;

const droplets = [
  droplet({ id: 1, name: "Plain", slug: "plain", lessons: [{ id: 1 }] as any }),
  droplet({ id: 2, name: "Reviewing", slug: "reviewing", inReview: true }),
  droplet({
    id: 3,
    name: "Fix me",
    slug: "fix-me",
    changesRequested: true,
    reviewNote: "Tighten the intro",
  }),
  droplet({ id: 4, name: "Live", slug: "live", status: "published" }),
  droplet({
    id: 5,
    name: "Live edit",
    slug: "live-edit",
    originalDropletId: 4,
  }),
  droplet({ id: 6, name: "Out", slug: "out", status: "published" }),
];

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getByRole("link").textContent);

describe("CreatorTable", () => {
  beforeEach(() => {
    push.mockClear();
    search = "tab=droplets";
  });

  it("renders the four columns with a link to the draft", () => {
    render(<CreatorTable tab="droplets" droplets={droplets} />);
    expect(
      screen.getAllByRole("columnheader").map((h) => h.textContent),
    ).toEqual(["Title", "Status", "Contents", "Updated"]);
    expect(screen.getByRole("link", { name: "Plain" })).toHaveAttribute(
      "href",
      "/draft/d/plain",
    );
    expect(screen.getByRole("link", { name: "Live" })).toHaveAttribute(
      "href",
      "/draft/d/live-edit",
    );
  });

  it.each([
    ["draft", ["Plain"]],
    ["review", ["Reviewing"]],
    ["changes", ["Fix me"]],
    ["live", ["Live edit"]],
    ["published", ["Live", "Out"]],
  ])("filters by status=%s from the URL", (status, expected) => {
    search = `tab=droplets&status=${status}`;
    render(<CreatorTable tab="droplets" droplets={droplets} />);
    expect(names().sort()).toEqual([...expected].sort());
  });

  it("shows every row for status=all or none", () => {
    render(<CreatorTable tab="droplets" droplets={droplets} />);
    expect(names()).toHaveLength(6);
  });

  it("shows lessons, the reviewer note and a hidden-on-phone layout", () => {
    render(<CreatorTable tab="droplets" droplets={droplets} />);
    expect(screen.getByText("1 lesson")).toBeInTheDocument();
    expect(screen.getAllByText("0 lessons").length).toBeGreaterThan(0);
    expect(screen.getByText("Tighten the intro").closest("p")).toHaveClass(
      "text-warning",
    );
    const header = screen.getByRole("columnheader", { name: "Contents" });
    expect(header).toHaveClass("hidden", "sm:table-cell");
    expect(screen.getByText("1 lesson")).toHaveClass("hidden", "sm:table-cell");
    expect(screen.getByText("Changes requested")).toBeInTheDocument();
  });

  it("counts droplets in playlists and islands in voyages", () => {
    const { unmount } = render(
      <CreatorTable
        tab="playlists"
        playlists={[
          {
            id: 1,
            name: "P",
            slug: "p",
            isPublic: false,
            droplets: [{ id: 1 }, { id: 2 }, { id: 3 }],
          } as Playlist,
        ]}
      />,
    );
    expect(screen.getByText("3 droplets")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "P" })).toHaveAttribute(
      "href",
      "/draft/p/p",
    );
    unmount();
    render(
      <CreatorTable
        tab="voyages"
        voyages={[
          {
            id: 1,
            name: "V",
            slug: "v",
            status: "published",
            voyage_nodes: [1, 2, 3, 4, 5].map((id) => ({ id })),
          } as unknown as Voyage,
        ]}
      />,
    );
    expect(screen.getByText("5 islands")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
  });

  it("shows an empty state with the matching New button", () => {
    render(<CreatorTable tab="playlists" playlists={[]} />);
    expect(screen.getByText("No playlists yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New playlist" })).toHaveAttribute(
      "href",
      "/new/playlist",
    );
  });

  it("asks the droplet dialog to open from the empty state", () => {
    render(<CreatorTable tab="droplets" droplets={[]} />);
    expect(screen.getByText("No droplets yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New droplet" }));
    expect(push).toHaveBeenCalledWith("/my-content?tab=droplets&new=droplet");
  });

  it("offers Show all when only the status hides everything", () => {
    search = "tab=droplets&status=changes&q=";
    render(
      <CreatorTable tab="droplets" droplets={[droplets[0], droplets[1]]} />,
    );
    expect(screen.getByText("Nothing with this status")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(push).toHaveBeenCalledWith("/my-content?tab=droplets&q=");
  });
});
