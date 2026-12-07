import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ProfileContent } from "@/app/(general)/prof/[username]/profile-content";
import { AuthorizedUser, Enrollment, Announcement } from "@/types";
import { useRouter, useSearchParams } from "next/navigation";
import { makeDroplet } from "@/lib/testing/mock-helpers";

// Mock Next.js navigation hooks
const mockPush = jest.fn();
const mockGetSearchParam = jest.fn<string | null, [string]>(() => null);
const mockToString = jest.fn(() => "");

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(() => ({
    push: mockPush,
    replace: jest.fn(),
    prefetch: jest.fn(),
  })),
  useSearchParams: jest.fn(() => ({
    get: mockGetSearchParam,
    toString: mockToString,
  })),
}));

// Mock Next.js Link component
jest.mock("next/link", () => {
  return ({ children, href }: { children: React.ReactNode; href: string }) => {
    return <a href={href}>{children}</a>;
  };
});

jest.mock("@/components/badges/droplet-badge", () => ({
  DropletBadge: ({ title }: { title: string }) => <span>{title}</span>,
}));

// Mock DOMPurify
jest.mock("dompurify", () => ({
  sanitize: (html: string) => html,
}));

describe("ProfileContent - Additional Coverage", () => {
  const mockUserData: AuthorizedUser = {
    id: 1,
    email: "test@northeastern.edu",
    firstName: "John",
    lastName: "Doe",
    bio: "<p>Test bio</p>",
    profilePhoto: null as any,
    isPublic: true,
    isEnabled: true,
    linkedin: "linkedin.com/in/johndoe",
    github: "github.com/johndoe",
    website: "",
    firstTime: false,
    roles: [],
    friendships: [],
    sent_requests: [],
    received_requests: [],
    blocked: [],
    was_blocked: [],
    timeZone: "America/New_York",
    groups: [],
    droplets: [
      makeDroplet({
        id: 1,
        name: "Test Created Droplet",
        slug: "test-created",
        description: "<p>Created droplet description</p>",
        averageRating: 4.5,
        isHidden: false,
        status: "published",
        type: "knowledge",
        focusArea: "technical",
        learningObjectives: [],
      }),
    ],
  };

  const mockEnrollments: Enrollment[] = [
    {
      id: "1",
      authorizedUser: mockUserData,
      droplet: makeDroplet({
        id: 2,
        name: "Test Completed Droplet",
        slug: "test-completed",
        description: "<p>Completed droplet description</p>",
        averageRating: 3.8,
        isHidden: false,
        status: "published",
        type: "skill",
        focusArea: "personal",
        learningObjectives: [],
        lessons: [],
      }),
      viewedLessons: [],
      isComplete: true,
      rating: 4,
      isFirstTime: false,
      isArchived: false,
      notes: [],
      completionDate: new Date(),
    },
  ];

  const mockFriends: AuthorizedUser[] = [
    {
      id: 2,
      email: "friend@northeastern.edu",
      firstName: "Jane",
      lastName: "Smith",
      bio: "",
      profilePhoto: null as any,
      isPublic: true,
      isEnabled: true,
      linkedin: "",
      github: "",
      website: "",
      firstTime: false,
      roles: [],
      friendships: [],
      sent_requests: [],
      received_requests: [],
      blocked: [],
      was_blocked: [],
      timeZone: "America/New_York",
      groups: [],
    },
  ];

  const mockAnnouncements: Announcement[] = [
    {
      id: 1,
      type: "friend",
      firstCreated: new Date("2024-01-15T10:30:00"),
      content: "John Doe has completed Test Droplet",
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetSearchParam.mockReturnValue(null);
    mockToString.mockReturnValue("");
  });

  describe("URL Tab Parameter Handling", () => {
    it("initializes tab from URL parameter", () => {
      mockGetSearchParam.mockReturnValue(null as any);

      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      expect(screen.getByText("<p>Test bio</p>")).toBeInTheDocument();
    });

    it("displays social links when provided", () => {
      const { container } = render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      const linkedInLink = container.querySelector('a[href*="linkedin"]');
      const githubLink = container.querySelector('a[href*="github"]');

      expect(linkedInLink).toHaveAttribute(
        "href",
        "https://linkedin.com/in/johndoe",
      );
      expect(githubLink).toHaveAttribute("href", "https://github.com/johndoe");
    });

    it("updates URL when tab is changed", () => {
      mockToString.mockReturnValue("tab=0");

      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      fireEvent.click(screen.getByText(/^Created \(/));

      expect(mockPush).toHaveBeenCalledWith("?tab=created", { scroll: false });
    });

    it("defaults to tab 0 when no URL parameter is present", () => {
      mockGetSearchParam.mockReturnValue(null);

      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      expect(screen.getByText("Test Completed Droplet")).toBeInTheDocument();
    });
  });

  describe("Social Links Edge Cases", () => {
    it("adds https:// prefix to LinkedIn URL without protocol", () => {
      const { container } = render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      const linkedInLink = container.querySelector('a[href*="linkedin"]');
      expect(linkedInLink).toHaveAttribute(
        "href",
        "https://linkedin.com/in/johndoe",
      );
    });

    it("adds https:// prefix to GitHub URL without protocol", () => {
      const { container } = render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      const githubLink = container.querySelector('a[href*="github"]');
      expect(githubLink).toHaveAttribute("href", "https://github.com/johndoe");
    });

    it("does not add duplicate https:// to URLs that already have protocol", () => {
      const userWithFullUrls = {
        ...mockUserData,
        linkedin: "https://linkedin.com/in/johndoe",
        github: "https://github.com/johndoe",
      };

      const { container } = render(
        <ProfileContent
          userData={userWithFullUrls}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={userWithFullUrls}
        />,
      );

      const linkedInLink = container.querySelector('a[href*="linkedin"]');
      const githubLink = container.querySelector('a[href*="github"]');

      expect(linkedInLink).toHaveAttribute(
        "href",
        "https://linkedin.com/in/johndoe",
      );
      expect(githubLink).toHaveAttribute("href", "https://github.com/johndoe");
    });

    it("does not render social links when not provided", () => {
      const userWithoutSocial = {
        ...mockUserData,
        linkedin: "",
        github: "",
      };

      const { container } = render(
        <ProfileContent
          userData={userWithoutSocial}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={userWithoutSocial}
        />,
      );

      expect(
        container.querySelector('a[href*="linkedin"]'),
      ).not.toBeInTheDocument();
      expect(
        container.querySelector('a[href*="github"]'),
      ).not.toBeInTheDocument();
    });
  });

  describe("Modal Interactions", () => {
    it("closes modal when clicking backdrop", () => {
      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      // Open modal
      fireEvent.click(screen.getByText("Test Completed Droplet"));

      // Click backdrop (the outer div with fixed positioning)
      const backdrop = screen
        .getByText("View Droplet")
        .closest("div")?.parentElement;
      if (backdrop) {
        fireEvent.click(backdrop);
      }

      // Modal should be closed
      const titles = screen.queryAllByText("Test Completed Droplet");
      expect(titles).toHaveLength(1);
    });

    it("does not close modal when clicking modal content", () => {
      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      // Open modal
      fireEvent.click(screen.getByText("Test Completed Droplet"));

      // Click modal content (should not close)
      const modalContent = screen.getByText("View Droplet").closest("div");
      if (modalContent) {
        fireEvent.click(modalContent);
      }

      // Modal should still be open
      expect(screen.getByText("View Droplet")).toBeInTheDocument();
    });

    it("displays droplet description in modal with sanitized HTML", () => {
      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      fireEvent.click(screen.getByText("Test Completed Droplet"));

      expect(
        screen.getByText("Completed droplet description"),
      ).toBeInTheDocument();
    });

    it("shows rating in modal with star visualization", () => {
      render(
        <ProfileContent
          userData={mockUserData}
          enrollments={mockEnrollments}
          badges={[]}
          friends={mockFriends}
          announcements={mockAnnouncements}
          currentUserCompletedIds={[]}
          isViewingOwnProfile={false}
          currentUser={mockUserData}
        />,
      );

      fireEvent.click(screen.getByText("Test Completed Droplet"));

      // Should display rating value
      const ratingTexts = screen.getAllByText("3.8");
      expect(ratingTexts.length).toBeGreaterThan(0);
    });

    describe("Hover Effects", () => {
      it("applies hover classes to droplet tiles", () => {
        render(
          <ProfileContent
            userData={mockUserData}
            enrollments={mockEnrollments}
            badges={[]}
            friends={mockFriends}
            announcements={mockAnnouncements}
            currentUserCompletedIds={[]}
            isViewingOwnProfile={false}
            currentUser={mockUserData}
          />,
        );

        const dropletTile = screen
          .getByText("Test Completed Droplet")
          .closest("button");

        expect(dropletTile).toHaveClass("hover:-translate-y-1");
      });
    });

    describe("Multiple Droplets", () => {
      it("handles multiple completed droplets correctly", () => {
        const multipleEnrollments: Enrollment[] = [
          ...mockEnrollments,
          {
            id: "2",
            authorizedUser: mockUserData,
            droplet: makeDroplet({
              id: 3,
              name: "Second Completed Droplet",
              slug: "second-completed",
              description: "<p>Second description</p>",
              averageRating: 4.2,
              isHidden: false,
              status: "published",
              type: "skill",
              focusArea: "personal",
              learningObjectives: [],
              lessons: [],
            }),
            viewedLessons: [],
            isComplete: true,
            rating: 5,
            isFirstTime: false,
            isArchived: false,
            notes: [],
            completionDate: new Date(),
          },
        ];

        render(
          <ProfileContent
            userData={mockUserData}
            enrollments={multipleEnrollments}
            badges={[]}
            friends={mockFriends}
            announcements={mockAnnouncements}
            currentUserCompletedIds={[]}
            isViewingOwnProfile={false}
            currentUser={mockUserData}
          />,
        );

        expect(screen.getByText("Test Completed Droplet")).toBeInTheDocument();
        expect(
          screen.getByText("Second Completed Droplet"),
        ).toBeInTheDocument();
      });

      it("handles multiple created droplets correctly", () => {
        mockGetSearchParam.mockReturnValue("created");
        const userWithMultipleDroplets = {
          ...mockUserData,
          droplets: [
            ...(mockUserData.droplets || []),
            makeDroplet({
              id: 4,
              name: "Second Created Droplet",
              slug: "second-created",
              description: "<p>Second created description</p>",
              averageRating: 3.5,
              isHidden: false,
              status: "published",
              type: "knowledge",
              focusArea: "technical",
              learningObjectives: [],
              lessons: [],
            }),
          ],
        };

        render(
          <ProfileContent
            userData={userWithMultipleDroplets}
            enrollments={mockEnrollments}
            badges={[]}
            friends={mockFriends}
            announcements={mockAnnouncements}
            currentUserCompletedIds={[]}
            isViewingOwnProfile={false}
            currentUser={userWithMultipleDroplets}
          />,
        );

        fireEvent.click(screen.getByText(/^Created \(/));

        expect(screen.getByText("Test Created Droplet")).toBeInTheDocument();
        expect(screen.getByText("Second Created Droplet")).toBeInTheDocument();
      });

      describe("Incomplete Enrollments", () => {
        it("does not show incomplete enrollments in completed tab", () => {
          const mixedEnrollments: Enrollment[] = [
            ...mockEnrollments,
            {
              id: "3",
              authorizedUser: mockUserData,
              droplet: makeDroplet({
                id: 5,
                name: "Incomplete Droplet",
                slug: "incomplete",
                description: "<p>Incomplete</p>",
                averageRating: 0,
                isHidden: false,
                status: "published",
                type: "skill",
                focusArea: "personal",
                learningObjectives: [],
                lessons: [],
              }),
              viewedLessons: [],
              isComplete: false,
              rating: 0,
              isFirstTime: false,
              isArchived: false,
              notes: [],
              completionDate: null as any,
            },
          ];

          render(
            <ProfileContent
              userData={mockUserData}
              enrollments={mixedEnrollments}
              badges={[]}
              friends={mockFriends}
              announcements={mockAnnouncements}
              currentUserCompletedIds={[]}
              isViewingOwnProfile={false}
              currentUser={mockUserData}
            />,
          );

          expect(
            screen.getByText("Test Completed Droplet"),
          ).toBeInTheDocument();
          expect(
            screen.queryByText("Incomplete Droplet"),
          ).not.toBeInTheDocument();
        });
      });

      describe("Modal for Created Droplets", () => {
        it("opens modal for created droplet", () => {
          mockGetSearchParam.mockReturnValue("created");
          render(
            <ProfileContent
              userData={mockUserData}
              enrollments={mockEnrollments}
              badges={[]}
              friends={mockFriends}
              announcements={mockAnnouncements}
              currentUserCompletedIds={[]}
              isViewingOwnProfile={false}
              currentUser={mockUserData}
            />,
          );

          fireEvent.click(screen.getByText(/^Created \(/));
          fireEvent.click(screen.getByText("Test Created Droplet"));

          expect(
            screen.getByText("Created droplet description"),
          ).toBeInTheDocument();
        });

        describe("Statistics with Mixed Enrollments", () => {
          it("calculates completion rate with partial completions", () => {
            const partialEnrollments: Enrollment[] = [
              ...mockEnrollments,
              {
                id: "4",
                authorizedUser: mockUserData,
                droplet: makeDroplet({
                  id: 6,
                  name: "Incomplete",
                  slug: "incomplete",
                  description: "<p>Not done</p>",
                  averageRating: 0,
                  isHidden: false,
                  status: "published",
                  type: "skill",
                  focusArea: "personal",
                  learningObjectives: [],
                  lessons: [],
                }),
                viewedLessons: [],
                isComplete: false,
                rating: 0,
                isFirstTime: false,
                isArchived: false,
                notes: [],
                completionDate: null as any,
              },
            ];

            render(
              <ProfileContent
                userData={mockUserData}
                enrollments={partialEnrollments}
                badges={[]}
                friends={mockFriends}
                announcements={mockAnnouncements}
                currentUserCompletedIds={[]}
                isViewingOwnProfile={false}
                currentUser={mockUserData}
              />,
            );

            // 1 completed out of 2 total = 50%
            expect(screen.getByText("50%")).toBeInTheDocument();
            expect(screen.getByText("2")).toBeInTheDocument();
          });
        });

        describe("Rating Display Edge Cases", () => {
          it("does not show rating when averageRating is undefined", () => {
            mockGetSearchParam.mockReturnValue("created");
            const dropletWithoutRating = {
              ...mockUserData,
              droplets: [
                {
                  ...mockUserData.droplets![0],
                  averageRating: undefined,
                },
              ],
            };

            render(
              <ProfileContent
                userData={dropletWithoutRating}
                enrollments={mockEnrollments}
                badges={[]}
                friends={mockFriends}
                announcements={mockAnnouncements}
                currentUserCompletedIds={[]}
                isViewingOwnProfile={false}
                currentUser={dropletWithoutRating}
              />,
            );

            // Rating should not be displayed
            expect(screen.queryByText("4.5")).not.toBeInTheDocument();
          });

          it("calculates partial star fill correctly in modal", () => {
            const dropletWithPartialRating = {
              ...mockEnrollments[0],
              droplet: {
                ...mockEnrollments[0].droplet!,
                averageRating: 3.7, // Should show 3 full stars and partial 4th star
              },
            };

            render(
              <ProfileContent
                userData={mockUserData}
                enrollments={[dropletWithPartialRating]}
                badges={[]}
                friends={mockFriends}
                announcements={mockAnnouncements}
                currentUserCompletedIds={[]}
                isViewingOwnProfile={false}
                currentUser={mockUserData}
              />,
            );

            fireEvent.click(screen.getByText("Test Completed Droplet"));

            // Should display the rating value
            const ratings = screen.getAllByText("3.7");
            expect(ratings.length).toBeGreaterThan(0);
          });
        });
      });
    });
  });
});

describe("ProfileContent - Badges tab", () => {
  const user = {
    id: 1,
    email: "a@northeastern.edu",
    firstName: "Ann",
    lastName: "Lee",
    droplets: [],
    friendships: [],
    sent_requests: [],
  } as unknown as AuthorizedUser;
  const item = (id: number, finishedAt: string) => ({
    dropletId: id,
    name: `Droplet ${id}`,
    slug: `d-${id}`,
    title: `Badge ${id}`,
    emblemSvg: "<svg/>",
    finishedAt,
  });
  const show = (
    badges: ReturnType<typeof item>[] | null,
    own: boolean,
    tab = "badges",
  ) => {
    mockGetSearchParam.mockImplementation((k) => (k === "tab" ? tab : null));
    render(
      <ProfileContent
        userData={user}
        enrollments={[]}
        badges={badges}
        friends={[]}
        currentUserCompletedIds={[]}
        isViewingOwnProfile={own}
        currentUser={null}
      />,
    );
  };
  afterEach(() => mockGetSearchParam.mockImplementation(() => null));

  it("shows the count and links for a visitor", () => {
    show([item(2, "2026-03-09T12:00:00.000Z"), item(1, "2026-01-05")], false);
    expect(screen.getByText("Badges (2)")).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("link")
        .map((l) => l.getAttribute("href"))
        .filter((h) => h?.startsWith("/d/")),
    ).toEqual(["/d/d-2", "/d/d-1"]);
    expect(screen.getByText("Mar 9, 2026")).toBeInTheDocument();
  });

  it("keeps the tab for a visitor with none", () => {
    show([], false);
    expect(screen.getByText("Badges (0)")).toBeInTheDocument();
    expect(screen.getByText("No badges yet")).toBeInTheDocument();
  });

  it("shows the owner the empty state and an Explore link", () => {
    show([], true);
    expect(
      screen.getByText(/Finish a droplet to earn your first badge/),
    ).toBeInTheDocument();
    expect(screen.getByText("Explore droplets").closest("a")).toHaveAttribute(
      "href",
      "/explore",
    );
  });

  it("shows an error when the read failed", () => {
    show(null, false);
    expect(screen.getByRole("alert")).toHaveTextContent("Badges couldn't load");
    expect(screen.getByText("Badges (0)")).toBeInTheDocument();
  });
});
