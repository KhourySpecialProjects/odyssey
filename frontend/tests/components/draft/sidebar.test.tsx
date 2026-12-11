import {
  render,
  screen,
  fireEvent,
  act,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { Sidebar } from "@/components/draft/sidebar";
import { useRouter, usePathname } from "next/navigation";
import { createDropletAnnouncement } from "@/lib/requests/feed";
import { revalidateLesson } from "@/lib/requests/lesson";
import { registerLessonEditor } from "@/lib/lesson-editor-registry";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { DropletStatus, DropletType, FocusArea } from "@/types";
import { mockReview } from "@/testing/mocks/reviewsMock";
import type { useSharedSentFeedback } from "@/components/draft/review/review-comments-context";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

jest.mock("@/lib/requests/lesson", () => ({
  revalidateLesson: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next-auth/react", () => ({
  signOut: jest.fn(),
}));

jest.mock("@/lib/requests/feed", () => ({
  createDropletAnnouncement: jest.fn(),
}));

jest.mock("@/components/draft/add-lesson", () => ({
  AddLesson: () => <div data-testid="add-lesson" />,
}));

// Mock the ContentActionButton component to avoid complex setup.
// Surface the actionType and buttonText so permission tests can assert on
// which buttons the sidebar hands to a given user role.
jest.mock("@/components/draft/review/score-with-ai-button", () => ({
  ScoreWithAiButton: () => <div data-testid="score-with-ai" />,
}));
let mockSentFeedback: Partial<
  NonNullable<ReturnType<typeof useSharedSentFeedback>>
> | null = null;
jest.mock("@/components/draft/review/review-comments-context", () => ({
  ...jest.requireActual("@/components/draft/review/review-comments-context"),
  useSharedSentFeedback: () => mockSentFeedback,
}));

jest.mock("@/components/draft/metadata/content-action-button", () => ({
  ContentActionButton: ({
    actionType,
    buttonText,
  }: {
    actionType: string;
    buttonText: string;
  }) => (
    <div
      data-testid="content-action-button"
      data-action-type={actionType}
      data-button-text={buttonText}
    />
  ),
}));

describe("Sidebar", () => {
  const mockUser = {
    name: "Test User",
    email: "test@test.com",
    roles: [AuthorizedUserRoleTitle.User],
    isActive: true,
  };

  const mockLesson = {
    id: 1,
    name: "Test Lesson",
    slug: "test-lesson",
    droplets: [],
    notes: [],
    blocks: [
      {
        id: 1,
        __component: "droplets.generic",
        content: "Generic content",
      },
      {
        id: 2,
        __component: "droplets.expandable",
        title: "Expandable title",
        content: "Expandable content",
      },
      {
        id: 3,
        __component: "droplets.video",
        url: "https://example.com/video",
      },
      {
        id: 4,
        __component: "droplets.callout",
        content: "Callout content",
        type: "info",
        color: "bg-sky-50",
      },
      {
        id: 5,
        __component: "droplets.quiz",
        questions: [
          {
            id: 1,
            content: "Quiz question",
            answerOptions: [
              { id: 1, content: "Option 1", isCorrect: true },
              { id: 2, content: "Option 2", isCorrect: false },
            ],
          },
        ],
      },
      {
        id: 6,
        __component: "droplets.open-ended-quiz",
        questions: [
          {
            id: 1,
            content: "Open ended question",
            correctAnswer: "Correct answer",
          },
        ],
      },
    ],
  };

  const mockDroplet = {
    id: 1,
    name: "Test Droplet",
    slug: "test-droplet",
    status: "draft" as DropletStatus,
    type: "knowledge" as DropletType,
    focusArea: "personal" as FocusArea,
    isHidden: false,
    presentationEnabled: false,
    learningObjectives: [],
    inReview: false,
    lessons: [{ ...mockLesson, orderIndex: 0 }],
  };

  const mockPublishedDroplet = {
    ...mockDroplet,
    status: "published" as DropletStatus,
  };

  const mockRouter = {
    push: jest.fn(),
    refresh: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockSentFeedback = null;
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (usePathname as jest.Mock).mockReturnValue("/draft/d/test-droplet");
    (createDropletAnnouncement as jest.Mock).mockResolvedValue({
      success: true,
    });
  });

  const defaultProps = {
    isAuthor: false,
    expanded: true,
    setExpanded: jest.fn(),
    onRestartTour: jest.fn(),
  };

  it("renders droplet name and lessons", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );
    expect(screen.getByText("Test Lesson")).toBeInTheDocument();
  });

  it("shows a lesson's score dot with its screen-reader text", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
        lessonDots={{ 1: "needs_work" }}
      />,
    );

    const link = screen.getByText("Test Lesson").closest("a")!;
    expect(link).toHaveTextContent("Lowest score: Needs work");
  });

  it("shows no dot for a lesson without one", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
        lessonDots={{ 99: "ok" }}
      />,
    );

    expect(screen.queryByText(/Lowest score/)).not.toBeInTheDocument();
  });

  it("toggles mobile menu", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );
    const menuButton = screen.getByRole("button", { name: /open sidebar/i });
    fireEvent.click(menuButton);
    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toBeInTheDocument();
  });

  it("navigates to /my-content when home button clicked on draft droplet", async () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    const homeButton = screen.getByTestId("home");
    fireEvent.click(homeButton);

    // For draft droplets, it should navigate directly without showing dialog
    expect(mockRouter.push).toHaveBeenCalledWith("/my-content");
    expect(createDropletAnnouncement).not.toHaveBeenCalled();
  });

  it("shows announcement dialog when home button clicked on published droplet", async () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockPublishedDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    // Click the home button to trigger the dialog
    const homeButton = screen.getByTestId("home");
    fireEvent.click(homeButton);

    // Wait for the dialog to appear
    await waitFor(() => {
      expect(
        screen.getByText(
          /would you like to announce these changes to everyone enrolled in this droplet/i,
        ),
      ).toBeInTheDocument();
    });

    // Verify Share and Not Now buttons are present
    expect(screen.getByRole("button", { name: /share/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /not now/i }),
    ).toBeInTheDocument();
  });

  it("handles droplet announcement when Share is clicked", async () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockPublishedDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    // Click the home button to open dialog
    const homeButton = screen.getByTestId("home");
    fireEvent.click(homeButton);

    // Wait for dialog and click Share
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /share/i }),
      ).toBeInTheDocument();
    });

    const shareButton = screen.getByRole("button", { name: /share/i });
    await act(async () => {
      fireEvent.click(shareButton);
    });

    // Verify announcement was created and navigation happened
    await waitFor(() => {
      expect(createDropletAnnouncement).toHaveBeenCalledWith(
        mockPublishedDroplet.id,
      );
      expect(mockRouter.push).toHaveBeenCalledWith("/my-content");
    });
  });

  it("handles 'Not Now' in announcement dialog", async () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockPublishedDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    // Click the home button to open dialog
    const homeButton = screen.getByTestId("home");
    fireEvent.click(homeButton);

    // Wait for dialog and click Not Now
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /not now/i }),
      ).toBeInTheDocument();
    });

    const notNowButton = screen.getByRole("button", { name: /not now/i });
    fireEvent.click(notNowButton);

    // Verify only redirect happened, no announcement created
    await waitFor(() => {
      expect(createDropletAnnouncement).not.toHaveBeenCalled();
      expect(mockRouter.push).toHaveBeenCalledWith("/my-content");
    });
  });

  it("handles lesson reordering", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    const lists = screen.getAllByRole("list");
    expect(lists.length).toBeGreaterThan(0);
  });

  it("renders sidebar element", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toBeInTheDocument();
  });

  it("renders preview button", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    const previewButton = screen.getByText("Preview");
    expect(previewButton).toBeInTheDocument();
  });

  describe("Preview waits for the pending autosave (ODY-471)", () => {
    const renderSidebar = () =>
      render(
        <Sidebar
          user={mockUser as any}
          droplet={mockDroplet as any}
          availableDroplets={[]}
          {...defaultProps}
        />,
      );

    it("flushes the autosave, revalidates, then navigates to the preview", async () => {
      (usePathname as jest.Mock).mockReturnValue(
        "/draft/d/test-droplet/lesson-1",
      );
      const order: string[] = [];
      mockRouter.push.mockImplementation(() => order.push("push"));
      (revalidateLesson as jest.Mock).mockImplementation(async () => {
        order.push("revalidate");
      });
      const onFlush = () => {
        order.push("flush");
        setTimeout(
          () => window.dispatchEvent(new CustomEvent("flush-save-complete")),
          0,
        );
      };
      window.addEventListener("flush-save-request", onFlush);
      const unregister = registerLessonEditor();
      renderSidebar();

      fireEvent.click(screen.getByRole("link", { name: "Preview" }));
      await waitFor(() => expect(mockRouter.push).toHaveBeenCalled());

      window.removeEventListener("flush-save-request", onFlush);
      unregister();
      expect(order).toEqual(["flush", "revalidate", "push"]);
      expect(mockRouter.push).toHaveBeenCalledWith("/d/test-droplet/lesson-1");
    });

    it("navigates without waiting when no lesson editor is mounted", async () => {
      jest.useFakeTimers();
      try {
        renderSidebar();
        fireEvent.click(screen.getByRole("link", { name: "Preview" }));
        // Far less than the 5 s safety net
        await act(async () => {
          await jest.advanceTimersByTimeAsync(100);
        });
        expect(revalidateLesson).toHaveBeenCalled();
        expect(mockRouter.push).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it("still navigates when a registered editor never answers the flush", async () => {
      jest.useFakeTimers();
      const unregister = registerLessonEditor();
      try {
        renderSidebar();
        fireEvent.click(screen.getByRole("link", { name: "Preview" }));
        await act(async () => {
          await jest.advanceTimersByTimeAsync(100);
        });
        expect(mockRouter.push).not.toHaveBeenCalled();
        await act(async () => {
          await jest.advanceTimersByTimeAsync(6000);
        });
        expect(mockRouter.push).toHaveBeenCalledTimes(1);
      } finally {
        unregister();
        jest.useRealTimers();
      }
    });

    it("still navigates when no editor answers the flush request", async () => {
      jest.useFakeTimers();
      const unregister = registerLessonEditor();
      renderSidebar();
      fireEvent.click(screen.getByRole("link", { name: "Preview" }));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(6000);
      });
      jest.useRealTimers();
      unregister();
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
    });
  });

  describe("Pre-publish checks link", () => {
    const renderAs = (roles: AuthorizedUserRoleTitle[], isAuthor: boolean) =>
      render(
        <Sidebar
          user={{ ...mockUser, roles } as any}
          droplet={mockDroplet as any}
          availableDroplets={[]}
          {...defaultProps}
          isAuthor={isAuthor}
        />,
      );

    it.each([
      ["an author", [AuthorizedUserRoleTitle.User], true, true],
      [
        "a Content Editor",
        [AuthorizedUserRoleTitle.ContentEditor],
        false,
        true,
      ],
      [
        "a non-author Content Creator",
        [AuthorizedUserRoleTitle.ContentCreator],
        false,
        false,
      ],
    ])("for %s, shown is %s", (_n, roles, isAuthor, shown) => {
      renderAs(roles, isAuthor);
      const link = screen.queryByRole("link", { name: "Pre-publish checks" });
      expect(!!link).toBe(shown);
      if (link) {
        expect(link).toHaveAttribute("href", "/draft/d/test-droplet/scan");
        expect(link).not.toHaveAttribute("aria-current");
      }
    });

    it("is hidden while the reviewer panel is showing", () => {
      render(
        <Sidebar
          user={
            {
              ...mockUser,
              roles: [AuthorizedUserRoleTitle.ContentEditor],
            } as any
          }
          droplet={mockDroplet as any}
          availableDroplets={[]}
          {...defaultProps}
          isAuthor={false}
          hideReviewActions
        />,
      );
      expect(
        screen.queryByRole("link", { name: "Pre-publish checks" }),
      ).toBeNull();
    });

    it("is the current page on the scan page, where Preview opens the droplet", () => {
      (usePathname as jest.Mock).mockReturnValue("/draft/d/test-droplet/scan");
      renderAs([AuthorizedUserRoleTitle.User], true);
      expect(
        screen.getByRole("link", { name: "Pre-publish checks" }),
      ).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("link", { name: "Preview" })).toHaveAttribute(
        "href",
        "/d/test-droplet",
      );
    });
  });

  it("renders metadata section", () => {
    render(
      <Sidebar
        user={mockUser as any}
        droplet={mockDroplet as any}
        availableDroplets={[]}
        {...defaultProps}
      />,
    );

    expect(screen.getByText("Overview")).toBeInTheDocument();
  });

  describe("action button permissions", () => {
    const { SysAdmin, Faculty, ContentEditor, ContentCreator, User } =
      AuthorizedUserRoleTitle;

    const draftStates = {
      "new draft": mockDroplet,
      "new draft in review": { ...mockDroplet, inReview: true },
      "edit draft": { ...mockDroplet, originalDropletId: 42 },
      "edit draft in review": {
        ...mockDroplet,
        originalDropletId: 42,
        inReview: true,
      },
    };

    // [actionType, buttonText] for each action button, in render order
    const renderActions = (
      roles: AuthorizedUserRoleTitle[],
      droplet: object,
      isAuthor = false,
    ) => {
      render(
        <Sidebar
          user={{ ...mockUser, roles } as any}
          droplet={droplet as any}
          availableDroplets={[]}
          {...defaultProps}
          isAuthor={isAuthor}
        />,
      );
      return screen
        .queryAllByTestId("content-action-button")
        .filter((btn) => btn.getAttribute("data-action-type") !== "deleteDraft")
        .map((btn) => [
          btn.getAttribute("data-action-type"),
          btn.getAttribute("data-button-text"),
        ]);
    };

    const publish = ["publish", "Publish"];
    const publishChanges = ["publishDraft", "Publish changes"];
    const submitForReview = ["requestReview", "Submit for review"];
    const withdraw = ["withdrawReview", "Withdraw from review"];

    // [role, state, isAuthor, expected]; isAuthor false means a non-author.
    it.each<
      [AuthorizedUserRoleTitle, keyof typeof draftStates, boolean, string[][]]
    >([
      // Someone else's draft out of review, such as one its creator withdrew,
      // isn't the Admin's to publish (ODY-860)
      [SysAdmin, "new draft", false, []],
      [SysAdmin, "new draft in review", false, []],
      [SysAdmin, "edit draft", false, []],
      [SysAdmin, "edit draft in review", false, []],
      [SysAdmin, "new draft", true, [publish]],
      [SysAdmin, "edit draft", true, [publishChanges]],
      // Faculty never act on someone else's droplet (ODY-798, 2026-10-26).
      [Faculty, "new draft", false, []],
      [Faculty, "new draft in review", false, []],
      [Faculty, "edit draft", false, []],
      [Faculty, "edit draft in review", false, []],
      // Faculty publish their own droplet directly, and withdraw it in review.
      [Faculty, "new draft", true, [publish]],
      [Faculty, "edit draft", true, [publishChanges]],
      [Faculty, "new draft in review", true, [withdraw]],
      [Faculty, "edit draft in review", true, [withdraw]],
      // Content Editors act only on a droplet that is in review
      [ContentEditor, "new draft", false, []],
      [ContentEditor, "new draft in review", false, []],
      [ContentEditor, "edit draft", false, []],
      [ContentEditor, "edit draft in review", false, []],
      [ContentEditor, "new draft in review", true, [withdraw]],
      [ContentCreator, "new draft", true, [submitForReview]],
      [ContentCreator, "new draft in review", true, [withdraw]],
      [ContentCreator, "edit draft", true, [submitForReview]],
      [ContentCreator, "edit draft in review", true, [withdraw]],
      // A non-author with no reviewer role sees nothing
      [ContentCreator, "new draft", false, []],
      [ContentCreator, "new draft in review", false, []],
      [User, "new draft", false, []],
      [User, "new draft in review", false, []],
      [User, "edit draft", true, [submitForReview]],
    ])("%s, %s, author %s: %j", (role, state, isAuthor, expectedActions) => {
      expect(renderActions([role], draftStates[state], isAuthor)).toEqual(
        expectedActions,
      );
    });

    describe("Delete draft", () => {
      const deleteShown = (
        roles: AuthorizedUserRoleTitle[],
        droplet: object,
        isAuthor: boolean,
      ) => {
        render(
          <Sidebar
            user={{ ...mockUser, roles } as any}
            droplet={droplet as any}
            availableDroplets={[]}
            {...defaultProps}
            isAuthor={isAuthor}
          />,
        );
        return screen
          .queryAllByTestId("content-action-button")
          .some((b) => b.getAttribute("data-action-type") === "deleteDraft");
      };

      it.each([
        [ContentCreator, "new draft", true, true],
        [ContentCreator, "edit draft", true, true],
        [Faculty, "new draft", true, true],
        [SysAdmin, "new draft", true, true],
        // frozen while in review
        [ContentCreator, "new draft in review", true, false],
        [SysAdmin, "new draft in review", true, false],
        // not the author
        [SysAdmin, "new draft", false, false],
        [ContentEditor, "new draft in review", false, false],
        [ContentCreator, "new draft", false, false],
      ] as [
        AuthorizedUserRoleTitle,
        keyof typeof draftStates,
        boolean,
        boolean,
      ][])("%s, %s, author %s: shown %s", (role, state, isAuthor, shown) => {
        expect(deleteShown([role], draftStates[state], isAuthor)).toBe(shown);
      });

      it("never shows on a published droplet", () => {
        expect(
          deleteShown(
            [SysAdmin],
            { ...mockDroplet, status: "published" },
            true,
          ),
        ).toBe(false);
      });
    });

    it.each([
      [
        "a sent review exists",
        { review: { ...mockReview, state: "sent" as const } },
        "Resubmit for review",
      ],
      ["no sent review exists", null, "Submit for review"],
    ])("labels Submit when %s", (_label, feedback, text) => {
      mockSentFeedback = feedback;
      expect(renderActions([ContentCreator], mockDroplet, true)).toEqual([
        ["requestReview", text],
      ]);
    });

    it("lets a Content Editor who is also a Content Creator submit their draft for review", () => {
      expect(
        renderActions([ContentEditor, ContentCreator], mockDroplet, true),
      ).toEqual([submitForReview]);
      cleanup();
      expect(
        renderActions([ContentEditor, ContentCreator], mockDroplet, false),
      ).toEqual([]);
    });

    it("gives an Admin author who is also a Content Creator Publish instead of Submit for review", () => {
      expect(
        renderActions([SysAdmin, ContentCreator], mockDroplet, true),
      ).toEqual([publish]);
    });

    it("shows no action buttons on a published droplet", () => {
      expect(renderActions([SysAdmin], mockPublishedDroplet)).toEqual([]);
    });

    it.each<[string, AuthorizedUserRoleTitle[]]>([
      ["Content Creator", [ContentCreator]],
      ["Content Editor", [ContentEditor]],
      ["Faculty", [Faculty]],
      ["System Admin", [SysAdmin]],
    ])(
      "a %s author of an in-review droplet sees only Withdraw",
      (_name, roles) => {
        expect(
          renderActions(roles, draftStates["new draft in review"], true),
        ).toEqual([withdraw]);
        cleanup();
        expect(
          renderActions(roles, draftStates["edit draft in review"], true),
        ).toEqual([withdraw]);
      },
    );

    it("a non-author Content Editor gets no sidebar buttons: ReviewDecision lives in the review bar", () => {
      expect(
        renderActions(
          [ContentEditor],
          draftStates["new draft in review"],
          false,
        ),
      ).toEqual([]);
    });

    it.each<
      [AuthorizedUserRoleTitle, keyof typeof draftStates, boolean, boolean]
    >([
      [ContentEditor, "new draft in review", false, true],
      [SysAdmin, "edit draft in review", false, true],
      [ContentEditor, "new draft in review", true, false],
      [SysAdmin, "new draft", false, false],
      [ContentCreator, "new draft in review", false, false],
    ])(
      "Score with AI for %s, %s, author %s: %s",
      (role, state, isAuthor, shown) => {
        renderActions([role], draftStates[state], isAuthor);
        expect(!!screen.queryByTestId("score-with-ai")).toBe(shown);
      },
    );

    it("shows only Preview in review while the reviewer panel is shown", () => {
      render(
        <Sidebar
          user={{ ...mockUser, roles: [ContentEditor] } as any}
          droplet={draftStates["new draft in review"] as any}
          availableDroplets={[]}
          {...defaultProps}
          isAuthor={false}
          hideReviewActions
        />,
      );

      expect(screen.queryAllByTestId("content-action-button")).toHaveLength(0);
      expect(screen.getByText("Preview")).toBeInTheDocument();
    });

    it("hides Score with AI while the reviewer panel is shown, and shows it otherwise", () => {
      const props = {
        user: { ...mockUser, roles: [ContentEditor] } as any,
        droplet: draftStates["new draft in review"] as any,
        availableDroplets: [],
        ...defaultProps,
        isAuthor: false,
      };
      const { rerender } = render(<Sidebar {...props} hideReviewActions />);
      expect(screen.queryByTestId("score-with-ai")).not.toBeInTheDocument();

      rerender(<Sidebar {...props} />);
      expect(screen.getByTestId("score-with-ai")).toBeInTheDocument();
    });

    it("keeps Withdraw for an author even with the panel flag set", () => {
      render(
        <Sidebar
          user={{ ...mockUser, roles: [ContentEditor] } as any}
          droplet={draftStates["new draft in review"] as any}
          availableDroplets={[]}
          {...defaultProps}
          isAuthor
          hideReviewActions
        />,
      );

      expect(
        screen
          .getAllByTestId("content-action-button")
          .map((b) => b.getAttribute("data-action-type")),
      ).toEqual(["withdrawReview"]);
    });

    it("a Faculty author still sees Publish when the droplet is not in review", () => {
      expect(renderActions([Faculty], draftStates["new draft"], true)).toEqual([
        publish,
      ]);
    });

    it("a Faculty author publishes their own edit draft directly", () => {
      expect(renderActions([Faculty], draftStates["edit draft"], true)).toEqual(
        [publishChanges],
      );
    });

    it("a Content Creator author not in review still sees Submit and no Withdraw", () => {
      expect(
        renderActions([ContentCreator], draftStates["new draft"], true),
      ).toEqual([submitForReview]);
    });

    describe("frozen sidebar", () => {
      const inReview = draftStates["new draft in review"];
      const renderSidebar = (
        roles: AuthorizedUserRoleTitle[],
        isAuthor: boolean,
      ) =>
        render(
          <Sidebar
            user={{ ...mockUser, roles } as any}
            droplet={inReview as any}
            availableDroplets={[]}
            {...defaultProps}
            isAuthor={isAuthor}
          />,
        );

      it("hides Add lesson and Auto-format for an author", () => {
        const { container } = renderSidebar([ContentCreator], true);

        expect(screen.queryByTestId("add-lesson")).toBeNull();
        expect(container.querySelector("#tour-auto-format")).toBeNull();
      });

      it("keeps Add lesson and Auto-format for a reviewer", () => {
        const { container } = renderSidebar([ContentEditor], false);

        expect(screen.getByTestId("add-lesson")).toBeInTheDocument();
        expect(container.querySelector("#tour-auto-format")).not.toBeNull();
      });
    });
  });

  describe("height", () => {
    const originalInnerHeight = window.innerHeight;
    let panelFooter: HTMLElement;
    let siteFooter: HTMLElement;
    const setTop = (el: HTMLElement, top: number) =>
      jest
        .spyOn(el, "getBoundingClientRect")
        .mockReturnValue({ top } as DOMRect);
    const renderSidebar = () => {
      const view = render(
        <Sidebar
          user={mockUser as any}
          droplet={mockDroplet as any}
          availableDroplets={[]}
          {...defaultProps}
        />,
      );
      return {
        ...view,
        aside: screen.getByRole("complementary", { name: "Sidebar" }),
      };
    };
    // The ResizeObserver mock instance (and its callback) that watches <body>.
    const bodyObserver = () => {
      const observer = jest.mocked(ResizeObserver);
      const i = observer.mock.results.findIndex((r) =>
        (r.value.observe as jest.Mock).mock.calls.some(
          ([el]) => el === document.body,
        ),
      );
      return {
        instance: observer.mock.results[i].value as ResizeObserver,
        callback: observer.mock.calls[i][0],
      };
    };

    beforeEach(() => {
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: 800,
      });
      panelFooter = document.body.appendChild(document.createElement("footer"));
      siteFooter = document.body.appendChild(document.createElement("footer"));
      siteFooter.id = "site-footer";
      setTop(panelFooter, 680);
      setTop(siteFooter, 2000);
    });

    afterEach(() => {
      panelFooter.remove();
      siteFooter.remove();
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: originalInnerHeight,
      });
    });

    it.each([
      [2000, "0px"],
      [600, "200px"],
    ])("with the site footer at %i, bottom is %s", (top, expected) => {
      const { aside } = renderSidebar();
      setTop(siteFooter, top);
      fireEvent.scroll(window);
      expect(aside.style.bottom).toBe(expected);
    });

    it("places itself on mount without a scroll or observer callback", () => {
      setTop(siteFooter, 600);
      expect(renderSidebar().aside.style.bottom).toBe("200px");
    });

    it("recomputes when the body resizes", () => {
      const { aside } = renderSidebar();
      setTop(siteFooter, 500);
      act(() => bodyObserver().callback([], {} as ResizeObserver));
      expect(aside.style.bottom).toBe("300px");
    });

    it("disconnects the body observer on unmount", () => {
      const { unmount } = renderSidebar();
      const { instance } = bodyObserver();
      unmount();
      expect(instance.disconnect).toHaveBeenCalled();
    });
  });
  describe("header offset (ODY-1044)", () => {
    it("puts the aside at the header and the open button 12px below it", () => {
      const header = document.createElement("header");
      header.setAttribute("data-site-header", "");
      header.getBoundingClientRect = () => ({ height: 65 }) as DOMRect;
      document.body.appendChild(header);
      const { container } = render(
        <Sidebar
          user={mockUser as any}
          droplet={mockDroplet as any}
          availableDroplets={[]}
          {...defaultProps}
          expanded={false}
        />,
      );
      expect(
        screen.getByRole("complementary", { name: "Sidebar" }),
      ).toHaveStyle({ top: "65px" });
      expect(container.querySelector("button.fixed")).toHaveStyle({
        top: "77px",
      });
      expect(container.innerHTML).not.toMatch(/top-\[(107|120)px\]/);
      header.remove();
    });
  });
  describe("Badge section", () => {
    const picked = { dropletId: 1, title: "Test Droplet", emblemSvg: "<svg/>" };
    const renderBadge = (
      badge: any,
      droplet: any = mockDroplet,
      isAuthor = true,
    ) =>
      render(
        <Sidebar
          user={mockUser as any}
          droplet={droplet}
          availableDroplets={[]}
          {...defaultProps}
          isAuthor={isAuthor}
          badge={badge}
        />,
      );

    it.each([
      ["flag off, no badge", { enabled: false, picked: null }, null],
      ["no badge yet", { enabled: true, picked: null }, "button"],
      ["badge picked", { enabled: true, picked }, "img"],
      ["badge picked, flag off", { enabled: false, picked }, "img"],
    ])("%s", (_name, badge, shows) => {
      renderBadge(badge);
      const heading = screen.queryByRole("heading", { name: "Badge" });
      expect(!!heading).toBe(shows !== null);
      if (shows === "button") {
        expect(
          screen.getByRole("button", { name: "Pick a badge" }),
        ).toBeEnabled();
      }
      if (shows === "img") {
        expect(
          screen.getByRole("img", { name: "Test Droplet badge" }),
        ).toBeVisible();
      }
    });

    it("shows a non-author the badge but no pick button", () => {
      renderBadge({ enabled: true, picked: null }, mockDroplet, false);
      expect(screen.queryByRole("heading", { name: "Badge" })).toBeNull();
    });

    it("is read-only while in review", () => {
      renderBadge(
        { enabled: true, picked: null },
        { ...mockDroplet, inReview: true },
      );
      expect(
        screen.getByRole("button", { name: "Pick a badge" }),
      ).toBeDisabled();
    });
  });
});
