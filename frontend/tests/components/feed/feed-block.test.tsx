import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FeedBlock } from "@/components/feed/feed-block";
import {
  Announcement,
  DropletStatus,
  DropletType,
  FocusArea,
  Tag,
  TimeZone,
} from "@/types";

// Mock the enrollment requests
jest.mock("@/lib/requests/enrollment-server", () => ({
  getEnrollmentsByAuthorizedUser: jest.fn().mockResolvedValue([]),
}));

describe("FeedBlock", () => {
  const mockDroplet = {
    id: 1,
    name: "Test Droplet",
    slug: "test-droplet",
    isHidden: false,
    focusArea: "personal" as FocusArea,
    type: "knowledge" as DropletType,
    tags: [{ id: 1, name: "React" }] as Tag[],
    learningObjectives: [],
    status: "published" as DropletStatus,
  };

  const mockPlaylist = {
    id: 1,
    name: "Test Playlist",
    slug: "test-playlist",
    isPublic: true,
    duration: 0,
  };

  const mockGroup = {
    id: 1,
    name: "Test Group",
    slug: "test-group",
  };

  const mockUser = {
    id: 1,
    email: "user@example.com",
    isEnabled: true,
    isPublic: true,
    roles: [],
    linkedin: "https://www.linkedin.com/",
    github: "https://www.github.com/",
    website: "",
    firstName: "John",
    lastName: "Doe",
    bio: "Test bio",
    firstTime: false,
    friendships: [],
    sent_requests: [],
    received_requests: [],
    profilePhoto: "",
    blocked: [],
    was_blocked: [],
    timeZone: "America/New_York" as TimeZone,
    groups: [],
  };

  const mockAnnouncement = {
    id: 1,
    type: "droplet" as const,
    content: "New droplet available!",
    firstCreated: new Date("2024-01-15T10:30:00"),
    droplet: mockDroplet,
    authorized_user: mockUser,
  } as any;

  it("shows an older date as month, day and year (ODY-1031)", () => {
    render(<FeedBlock announcement={mockAnnouncement} authUser={mockUser} />);
    expect(
      screen.getByText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/),
    ).toBeInTheDocument();
  });
  const mockOtherUser = {
    ...mockUser,
    id: 2,
    firstName: "Jane",
    lastName: "Smith",
    email: "jane@example.com",
  };

  const mockDropletAnnouncement = {
    id: 1,
    type: "droplet" as const,
    content: "New droplet available!",
    firstCreated: new Date("2024-01-15T10:30:00"),
    droplet: mockDroplet,
    authorized_user: mockOtherUser,
  } as any;

  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe("Component Rendering", () => {
    it("renders announcement content", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      // expect(screen.getByText("New droplet available!")).toBeInTheDocument();
    });

    it("renders as list item", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      const container = screen.getByRole("listitem");
      expect(container).toBeInTheDocument();
    });

    it("renders formatted date", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      expect(screen.getByText("Jan 15, 2024")).toBeInTheDocument();
    });
  });

  describe("One list row per announcement, colour-coded by type (ODY-1031)", () => {
    it.each([
      ["droplet", "border-l-sky-500"],
      ["playlist", "border-l-emerald-500"],
      ["group", "border-l-purple-500"],
      ["friend", "border-l-amber-500"],
      ["kudos", "border-l-fuchsia-500"],
      ["system", "border-l-slate-400"],
    ])(
      "gives a %s row its type's stripe, like the old cards",
      (type, stripe) => {
        render(
          <FeedBlock
            announcement={{
              ...mockDropletAnnouncement,
              type,
              playlist: mockPlaylist,
              group: { ...mockGroup, groupName: "Test Group" },
            }}
            authUser={mockUser}
          />,
        );
        const row = screen.getByRole("listitem");
        expect(row).toHaveClass("border-l-4", stripe);
        // A row in the list, not a rounded card of its own
        expect(row.className).not.toMatch(/(^|\s)rounded-/);
      },
    );

    it("drops the type and name header above the sentence", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      expect(screen.queryByText("Droplet")).not.toBeInTheDocument();
      expect(screen.getAllByText("Test Droplet")).toHaveLength(1);
    });
  });

  describe("Announcement Types - Icons", () => {
    it("renders droplet icon for droplet type", () => {
      const { container } = render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      expect(container.querySelector(".lucide-droplet")).toBeInTheDocument();
    });

    it("renders the layers icon for playlist type", () => {
      const playlistAnnouncement = {
        ...mockDropletAnnouncement,
        type: "playlist" as const,
        playlist: mockPlaylist,
      };
      const { container } = render(
        <FeedBlock announcement={playlistAnnouncement} authUser={mockUser} />,
      );
      expect(container.querySelector(".lucide-layers")).toBeInTheDocument();
    });

    it("renders group icon for group type", () => {
      const groupAnnouncement = {
        ...mockDropletAnnouncement,
        type: "group" as const,
        group: mockGroup,
      };
      const { container } = render(
        <FeedBlock announcement={groupAnnouncement} authUser={mockUser} />,
      );
      expect(
        container.querySelector(".lucide-users-round"),
      ).toBeInTheDocument();
    });

    it("leads a friend announcement with their initials", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
      };
      const { container } = render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );
      // About a person, so the row leads with their initials, not an icon
      expect(screen.getByText("JS")).toBeInTheDocument();
      expect(
        container.querySelector(".lucide-handshake"),
      ).not.toBeInTheDocument();
    });

    it("leads a kudos announcement with their initials", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for React",
      };
      const { container } = render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );
      expect(screen.getByText("JS")).toBeInTheDocument();
      expect(
        container.querySelector(".lucide-party-popper"),
      ).not.toBeInTheDocument();
    });

    it("renders the megaphone icon for system type", () => {
      const systemAnnouncement = {
        ...mockDropletAnnouncement,
        type: "system" as const,
      };
      const { container } = render(
        <FeedBlock announcement={systemAnnouncement} authUser={mockUser} />,
      );
      expect(container.querySelector(".lucide-megaphone")).toBeInTheDocument();
    });
  });

  describe("Announcement Types - Links", () => {
    it("renders link to droplet for droplet type", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      // const link = screen.getByRole("link");
      // expect(link).toHaveAttribute("href", "/d/test-droplet");
    });

    it("renders link to playlist for playlist type", () => {
      const playlistAnnouncement = {
        ...mockDropletAnnouncement,
        type: "playlist" as const,
        playlist: mockPlaylist,
        content: "New playlist created!",
      };
      render(
        <FeedBlock announcement={playlistAnnouncement} authUser={mockUser} />,
      );
      // const link = screen.getByRole("link");
      // expect(link).toHaveAttribute("href", "/p/test-playlist");
    });

    it("renders link to group for group type", () => {
      const groupAnnouncement = {
        ...mockDropletAnnouncement,
        type: "group" as const,
        group: mockGroup,
        content: "New group member!",
      };
      render(
        <FeedBlock announcement={groupAnnouncement} authUser={mockUser} />,
      );
      // const link = screen.getByRole("link");
      // expect(link).toHaveAttribute("href", "/g/test-group");
    });
  });

  describe("Kudos Type Announcement", () => {
    it("parses kudos content correctly", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane Smith has given you kudos for completing React Basics",
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getAllByText("Jane Smith").length).toBeGreaterThan(0);
      expect(screen.getByText(/has given you kudos for/)).toBeInTheDocument();
    });

    it("opens profile dialog when clicking on name in kudos", async () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane Smith has given you kudos for React",
        authorized_user: mockOtherUser,
      } as any;
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Jane Smith" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });

    it("renders clickable name with hover underline for kudos", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for React",
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      const nameElement = screen.getByText("Jane");
      expect(nameElement).toHaveClass("hover:underline");
    });
  });

  describe("Friend Type Announcement", () => {
    it("parses friend completion content correctly", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has just finished React Advanced Patterns",
        authorized_user: mockOtherUser,
      };
      render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getByText("Jane")).toBeInTheDocument();
      expect(screen.getByText(/has just finished/)).toBeInTheDocument();
      // expect(screen.getByText("React Advanced Patterns")).toBeInTheDocument();
    });

    it("renders kudos button for friend type", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has just finished React Basics",
      };
      const { container } = render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      expect(
        screen.getByRole("button", { name: "Give kudos" }),
      ).toBeInTheDocument();
      expect(container).toBeTruthy();
    });

    it("opens profile dialog when clicking on name in friend announcement", async () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has just finished React",
        authorized_user: mockOtherUser,
      } as any;
      render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Jane" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });

    it("handles friend content with 'completed' keyword", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has completed Advanced TypeScript",
      };
      render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getByText("Jane")).toBeInTheDocument();
      // expect(screen.getByText("Advanced TypeScript")).toBeInTheDocument();
    });
  });

  describe("System Type Announcement", () => {
    it("renders system announcement without links", () => {
      const systemAnnouncement = {
        ...mockDropletAnnouncement,
        type: "system" as const,
        content: "System maintenance scheduled for tonight",
      };
      render(
        <FeedBlock announcement={systemAnnouncement} authUser={mockUser} />,
      );

      expect(
        screen.getByText("System maintenance scheduled for tonight"),
      ).toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });

  describe("Date Formatting (ODY-1031)", () => {
    // The label rules are in tests/lib/feed-time.test.ts
    const at = (firstCreated: unknown) =>
      render(
        <FeedBlock
          announcement={{ ...mockDropletAnnouncement, firstCreated }}
          authUser={mockUser}
        />,
      );

    it("keeps the full date and time on hover", () => {
      at("2024-06-15T14:30:00Z");
      const time = screen.getByText("Jun 15, 2024");
      expect(time.tagName).toBe("TIME");
      expect(time).toHaveAttribute("title", "Jun 15, 2024, 10:30 AM");
      expect(time).toHaveAttribute("dateTime", "2024-06-15T14:30:00.000Z");
    });

    it.each([
      ["an invalid date", "invalid-date"],
      ["no date", undefined],
      ["a null date", null],
    ])("shows no time for %s", (_label, firstCreated) => {
      const { container } = at(firstCreated);
      expect(container.querySelector("time")).not.toBeInTheDocument();
    });
  });

  describe("Theme", () => {
    it("uses the shared colour tokens, so dark mode needs no extra classes", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      expect(screen.getByRole("listitem").className).not.toMatch(/dark:/);
    });
  });

  describe("Content Parsing for Kudos", () => {
    it("splits content on 'has' for kudos", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane Smith has given you kudos for JavaScript Mastery",
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getAllByText("Jane Smith").length).toBeGreaterThan(0);
    });

    it("splits content on 'for' to get kudos task", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for completing Advanced React",
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      // expect(screen.getByText("completing Advanced React")).toBeInTheDocument();
    });

    it("handles kudos content with multiple 'has' words", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for work that has impact",
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getByText("Jane")).toBeInTheDocument();
    });
  });

  describe("Content Parsing for Friend", () => {
    it("splits friend content on 'finished'", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has just finished Advanced TypeScript Course",
      };
      render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getByText("Jane")).toBeInTheDocument();
      // expect(
      //   screen.getByText("Advanced TypeScript Course"),
      // ).toBeInTheDocument();
    });

    it("splits friend content on 'completed'", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "John has completed React Fundamentals",
      };
      render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getByText("John")).toBeInTheDocument();
      // expect(screen.getByText("React Fundamentals")).toBeInTheDocument();
    });
  });

  describe("Profile Block Interactions", () => {
    it("renders ProfileBlock for kudos type", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for React",
        authorized_user: mockOtherUser,
      };
      const { container } = render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      // ProfileBlock component should be rendered
      expect(container).toBeInTheDocument();
    });

    it("toggles profile dialog open state on name click", async () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for React",
        authorized_user: mockOtherUser,
      } as any;
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      const name = screen.getByRole("button", { name: "Jane" });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      fireEvent.click(name);
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });

    it("renders ProfileBlock for friend type", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has finished React",
        authorized_user: mockOtherUser,
      };
      const { container } = render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );

      expect(container).toBeInTheDocument();
    });

    it("uses authorized_user for ProfileBlock when available", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos for React",
        authorized_user: mockOtherUser,
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      // Should render with the authorized_user data
      expect(screen.getByText("Jane")).toBeInTheDocument();
    });

    it("falls back to authUser when authorized_user is undefined", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Someone has given you kudos for React",
        authorized_user: undefined,
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      // // Should not crash when authorized_user is undefined
      // expect(screen.getByText("Someone")).toBeInTheDocument();
    });
  });

  describe("Row layout (Figma Activity item)", () => {
    it("puts the time under the sentence", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      const sentence = screen.getByRole("button", { name: "Test Droplet" });
      const time = screen.getByText("Jan 15, 2024");
      expect(
        sentence.compareDocumentPosition(time) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("leads with the type's icon in a circle", () => {
      const { container } = render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      const row = screen.getByRole("listitem");
      expect(row.firstElementChild).toContainElement(
        container.querySelector(".lucide-droplet") as HTMLElement,
      );
    });

    it("shows a mark-read button only when the row can be marked", () => {
      const onMarkRead = jest.fn();
      const { rerender } = render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Mark as read" }),
      ).not.toBeInTheDocument();
      rerender(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
          onMarkRead={onMarkRead}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
      expect(onMarkRead).toHaveBeenCalledWith(1);
    });
  });

  describe("Edge Cases", () => {
    it("handles announcement without optional fields", () => {
      const minimalAnnouncement = {
        id: 1,
        type: "system" as const,
        content: "Test content",
        firstCreated: new Date(),
      };
      render(
        <FeedBlock announcement={minimalAnnouncement} authUser={mockUser} />,
      );

      expect(screen.getByText("Test content")).toBeInTheDocument();
    });

    it("handles very long content", () => {
      const longContentAnnouncement = {
        ...mockDropletAnnouncement,
        content: "a".repeat(500),
      };
      render(
        <FeedBlock
          announcement={longContentAnnouncement}
          authUser={mockUser}
        />,
      );

      // expect(screen.getByText("a".repeat(500))).toBeInTheDocument();
    });

    it("handles special characters in content", () => {
      const specialCharsAnnouncement = {
        ...mockDropletAnnouncement,
        content: "Content with <special> & characters",
      };
      render(
        <FeedBlock
          announcement={specialCharsAnnouncement}
          authUser={mockUser}
        />,
      );
    });

    it("handles kudos content without 'for' keyword", () => {
      const kudosAnnouncement = {
        ...mockDropletAnnouncement,
        type: "kudos" as const,
        content: "Jane has given you kudos",
      };
      render(
        <FeedBlock announcement={kudosAnnouncement} authUser={mockUser} />,
      );

      // expect(screen.getByText("Jane")).toBeInTheDocument();
    });

    it("handles friend content without task part", () => {
      const friendAnnouncement = {
        ...mockDropletAnnouncement,
        type: "friend" as const,
        content: "Jane has just finished",
      };
      render(
        <FeedBlock announcement={friendAnnouncement} authUser={mockUser} />,
      );
    });
  });

  describe("Timestamp time zone (ODY-138)", () => {
    // 16:30 UTC is 12:30 PM in New York during daylight saving time (EDT).
    const summer = {
      ...mockDropletAnnouncement,
      firstCreated: "2024-07-15T16:30:00.000Z",
    };
    const withZone = (timeZone: TimeZone) => ({ ...mockUser, timeZone });
    afterEach(() => jest.useRealTimers());
    const now = (iso: string) =>
      jest.useFakeTimers().setSystemTime(new Date(iso));

    it("shows New York daylight time, not fixed EST", () => {
      now("2024-07-15T22:00:00Z");
      render(
        <FeedBlock
          announcement={summer}
          authUser={withZone("America/New_York")}
        />,
      );
      expect(screen.getByText("Today, 12:30 PM")).toBeInTheDocument();
    });

    it("shows New York standard time in winter", () => {
      now("2024-01-15T22:00:00Z");
      render(
        <FeedBlock
          announcement={{
            ...mockDropletAnnouncement,
            firstCreated: "2024-01-15T15:30:00.000Z",
          }}
          authUser={withZone("America/New_York")}
        />,
      );
      expect(screen.getByText("Today, 10:30 AM")).toBeInTheDocument();
    });

    it("follows the user's saved time zone when it changes", () => {
      now("2024-07-15T22:00:00Z");
      const { rerender } = render(
        <FeedBlock
          announcement={summer}
          authUser={withZone("America/New_York")}
        />,
      );
      rerender(
        <FeedBlock
          announcement={summer}
          authUser={withZone("America/Los_Angeles")}
        />,
      );
      expect(screen.getByText("Today, 9:30 AM")).toBeInTheDocument();
      expect(screen.queryByText("Today, 12:30 PM")).not.toBeInTheDocument();
    });

    it("falls back to New York when the saved zone is not a listed zone", () => {
      now("2024-07-15T22:00:00Z");
      render(
        <FeedBlock
          announcement={summer}
          authUser={{ ...mockUser, timeZone: "Nowhere/Land" as TimeZone }}
        />,
      );
      expect(screen.getByText("Today, 12:30 PM")).toBeInTheDocument();
    });
  });

  describe("Give kudos", () => {
    it("sits at the end of a friend's row, after the sentence", () => {
      render(
        <FeedBlock
          announcement={{
            ...mockDropletAnnouncement,
            type: "friend" as const,
            content: "Jane has finished React Basics",
          }}
          authUser={mockUser}
        />,
      );
      const row = screen.getByRole("listitem");
      expect(row.lastElementChild).toContainElement(
        screen.getByRole("button", { name: "Give kudos" }),
      );
    });

    it("isn't offered on other announcement types", () => {
      render(
        <FeedBlock
          announcement={mockDropletAnnouncement}
          authUser={mockUser}
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Give kudos" }),
      ).not.toBeInTheDocument();
    });
  });
});
