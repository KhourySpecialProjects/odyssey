import { render, screen } from "@testing-library/react";
import { PlaylistContentCard } from "@/components/explore/playlist-content-card";
import type { Playlist } from "@/types";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));
jest.mock("@/lib/requests/playlist", () => ({
  archivePlaylist: jest.fn().mockResolvedValue({ success: true }),
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const playlist = (over: Record<string, unknown> = {}) =>
  ({
    id: 1,
    name: "Python Path",
    slug: "python-path",
    description: "<p>Start here</p>",
    duration: "short",
    isPublic: true,
    droplets: [
      {
        id: 1,
        name: "Basics",
        slug: "basics",
        focusArea: "technical",
        tags: [{ slug: "python" }],
        lessons: [{ id: 10 }, { id: 11 }],
      },
      {
        id: 2,
        name: "Loops",
        slug: "loops",
        focusArea: "professional",
        tags: [],
        lessons: [{ id: 20 }],
      },
    ],
    ...over,
  }) as unknown as Playlist;

const renderCard = (props = {}, p = playlist()) =>
  render(
    <ul>
      <PlaylistContentCard playlist={p} {...props} />
    </ul>,
  );

describe("PlaylistContentCard", () => {
  it("shows the kind, link, description, meta and a dot per focus area", () => {
    renderCard();
    expect(screen.getByText("Playlist")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Python Path" })).toHaveAttribute(
      "href",
      "/p/python-path",
    );
    expect(screen.getByText("Start here")).toBeInTheDocument();
    expect(
      screen.getByText("2 droplets · 3 lessons · Short"),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId("focus-dot")).toHaveLength(2);
  });

  it("leaves the duration out when the data has none", () => {
    renderCard({}, playlist({ duration: undefined }));
    expect(screen.getByText("2 droplets · 3 lessons")).toBeInTheDocument();
  });

  it("shows no progress before the playlist is started", () => {
    renderCard();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByText(/Next:/)).not.toBeInTheDocument();
  });

  it("shows progress and the next droplet once started", () => {
    renderCard({ completedLessonIds: [10, 11] });
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "2",
    );
    expect(screen.getByText("2 of 3 lessons")).toBeInTheDocument();
    expect(screen.getByText("Next: Loops")).toBeInTheDocument();
    expect(screen.getAllByTestId("archipelago-flag")).toHaveLength(1);
    expect(screen.getAllByTestId("archipelago-boat")).toHaveLength(1);
    expect(screen.getAllByTestId("archipelago-here")).toHaveLength(1);
  });

  it("keeps the due date badge and the creator's archive control", () => {
    const soon = new Date(Date.now() + 3 * 86400000).toISOString();
    renderCard({ dueDate: soon, isCreator: true });
    expect(screen.getByText(/Due in \d+ days?/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
  });

  it("hides the archive control from other learners", () => {
    renderCard();
    expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
  });
});
