import { render, screen } from "@testing-library/react";
import { getEmblemUrls } from "@/lib/badges/explore-emblems";
import { getPickedBadges } from "@/lib/requests/droplet-badge";

jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));

describe("a rejected badge fetch (ODY-1035)", () => {
  it("resolves to no emblems, so the grid still renders with fallback icons", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    (getPickedBadges as jest.Mock).mockRejectedValue(new Error("down"));
    const emblemUrls = await getEmblemUrls([1, 2]);
    expect(emblemUrls).toEqual({});

    jest.doMock("next/navigation", () => ({
      useRouter: () => ({ refresh: jest.fn() }),
      usePathname: () => "/explore",
      useSearchParams: () => new URLSearchParams(),
    }));
    const { SortedPlaylistsGrid } = await import(
      "@/components/explore/sorted-playlists-grid"
    );
    const { SearchProvider } = await import("@/contexts/SearchContext");
    render(
      <SearchProvider initialQuery="">
        <SortedPlaylistsGrid
          emblemUrls={emblemUrls}
          playlistsWithCompletion={[
            {
              id: 1,
              name: "Only Playlist",
              slug: "only",
              isPublic: true,
              droplets: [
                { id: 1, name: "D", focusArea: "technical", tags: [] },
              ],
            } as never,
          ]}
        />
      </SearchProvider>,
    );
    expect(screen.getByText("Only Playlist")).toBeInTheDocument();
    expect(screen.getByTestId("archipelago-focus-icon")).toBeInTheDocument();
  });
});
