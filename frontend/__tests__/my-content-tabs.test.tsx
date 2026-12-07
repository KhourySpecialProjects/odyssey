import { render, screen } from "@testing-library/react";
import { MyContentTabs } from "@/components/my-content/my-content-tabs";
import { Droplet, Playlist, Voyage } from "@/types";

// --- navigation mock ---------------------------------------------------
// handleTabChange calls router.push directly, so this is what we assert on.
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockSearchParamsString =
  "tab=droplets&focusArea=technical&visibility=archived";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/my-content",
  useSearchParams: () => new URLSearchParams(mockSearchParamsString),
}));

// --- child component mocks --------------------------------------------
jest.mock("@/components/my-content/my-content-toolbar", () => ({
  MyContentToolbar: ({ tab }: { tab: string }) => (
    <div data-testid="toolbar" data-tab={tab} />
  ),
}));
jest.mock("@/components/my-content/creator-table", () => ({
  CreatorTable: ({ tab }: { tab: string }) => (
    <div data-testid="table" data-tab={tab} />
  ),
}));

// --- fixtures ---------------------------------------------------------
const makeDroplet = (id: number): Droplet =>
  ({
    id,
    name: `Droplet ${id}`,
    slug: `droplet-${id}`,
    status: "published",
    type: "knowledge",
    focusArea: "technical",
    difficulty: "beginner",
    isHidden: false,
    learningObjectives: [],
  }) as Droplet;

const makePlaylist = (id: number): Playlist =>
  ({
    id,
    name: `Playlist ${id}`,
    slug: `playlist-${id}`,
    isPublic: true,
    duration: "short",
    isArchived: false,
  }) as Playlist;

const makeVoyage = (id: number): Voyage =>
  ({
    id,
    name: `Voyage ${id}`,
    slug: `voyage-${id}`,
    description: "",
    status: "published",
    isSequential: false,
    isArchived: false,
  }) as Voyage;

const defaultProps = {
  droplets: [makeDroplet(1), makeDroplet(2)],
  playlists: [makePlaylist(1)],
  voyages: [makeVoyage(1)],
  showPlaylists: true,
  showVoyages: true,
  currentUserId: 42,
};

function renderTabs(
  searchParams = "tab=droplets&focusArea=technical&visibility=archived",
) {
  mockSearchParamsString = searchParams;
  return render(<MyContentTabs {...defaultProps} />);
}

// --- tests ------------------------------------------------------------
describe("MyContentTabs", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const hrefOf = (name: RegExp) =>
    new URL(
      screen.getByRole("link", { name }).getAttribute("href") as string,
      "http://x",
    ).searchParams;

  it("renders the three tabs with unfiltered counts", () => {
    renderTabs();
    expect(
      screen.getByRole("link", { name: /droplets\s*2/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /playlists\s*1/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /voyages\s*1/i }),
    ).toBeInTheDocument();
  });

  it("renders the toolbar with the active tab", () => {
    renderTabs("tab=droplets");
    expect(screen.getByTestId("toolbar")).toHaveAttribute(
      "data-tab",
      "droplets",
    );
  });

  it.each(["droplets", "playlists", "voyages"])(
    "renders the %s table when that tab is active",
    (tab) => {
      renderTabs(`tab=${tab}`);
      expect(screen.getByTestId("table")).toHaveAttribute("data-tab", tab);
    },
  );

  describe("tab link params", () => {
    it("clears droplet-only params (focusArea) but keeps shared ones (visibility, status) for playlists", () => {
      renderTabs(
        "tab=droplets&focusArea=technical&visibility=archived&status=review",
      );
      const params = hrefOf(/playlists/i);
      expect(params.get("tab")).toBe("playlists");
      expect(params.get("visibility")).toBe("archived");
      expect(params.get("status")).toBe("review");
      expect(params.has("focusArea")).toBe(false);
    });

    it("keeps q and sort across tabs", () => {
      renderTabs("tab=droplets&q=python&sort=name%3Aasc");
      const params = hrefOf(/playlists/i);
      expect(params.get("q")).toBe("python");
      expect(params.get("sort")).toBe("name:asc");
    });

    it("clears the playlists-only public param for voyages", () => {
      renderTabs("tab=playlists&public=public&visibility=active");
      const params = hrefOf(/voyages/i);
      expect(params.get("tab")).toBe("voyages");
      expect(params.get("visibility")).toBe("active");
      expect(params.has("public")).toBe(false);
    });
  });
});
