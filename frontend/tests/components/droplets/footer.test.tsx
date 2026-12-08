import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DropletFooter from "@/components/droplets/footer";
import { usePathname, useRouter } from "next/navigation";
import { updateViewedLessons } from "@/lib/requests/enrollment";
import { useViewedLessonsStore } from "@/stores/viewed-lessons-store";
import { toast } from "sonner";
import { refreshStreakAfterLesson } from "@/components/streaks/streak-lesson-banner";

const mockPush = jest.fn();
const mockRefresh = jest.fn();

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}));

jest.mock("@/lib/requests/enrollment", () => ({
  updateViewedLessons: jest.fn(),
}));

// Tested in tests/components/streaks; here only when the footer asks
jest.mock("@/components/streaks/streak-lesson-banner", () => ({
  StreakLessonBanner: () => null,
  refreshStreakAfterLesson: jest.fn(),
}));

// Restored before each test (one test swaps in a throwing markViewed)
const initialViewedLessonsState = useViewedLessonsStore.getState();

describe("DropletFooter", () => {
  const mockDroplet = {
    slug: "test-droplet",
    lessons: [
      { id: 1, slug: "lesson-1", name: "Lesson 1" },
      { id: 2, slug: "lesson-2", name: "Lesson 2" },
      { id: 3, slug: "lesson-3", name: "Lesson 3" },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
      refresh: mockRefresh,
    });
    useViewedLessonsStore.setState({
      ...initialViewedLessonsState,
      pendingViewed: {},
    });
    (updateViewedLessons as jest.Mock).mockResolvedValue({});

    // Clear any existing quiz elements
    document.body.innerHTML = "";
  });

  describe("Returns Null Cases", () => {
    it("returns null when no droplet lessons", () => {
      const noLessonsDroplet = { slug: "test" };
      (usePathname as jest.Mock).mockReturnValue("/d/test");

      const { container } = render(
        <DropletFooter droplet={noLessonsDroplet as any} />,
      );

      expect(container.firstChild).toBeNull();
    });

    it("returns null when lessons is undefined", () => {
      const undefinedLessonsDroplet = {
        slug: "test",
        lessons: undefined,
      };
      (usePathname as jest.Mock).mockReturnValue("/d/test");

      const { container } = render(
        <DropletFooter droplet={undefinedLessonsDroplet as any} />,
      );

      expect(container.firstChild).toBeNull();
    });
  });

  describe("Overview Page Navigation", () => {
    it("renders navigation for overview page", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText("Next")).toBeInTheDocument();
      expect(screen.queryByText("Previous")).not.toBeInTheDocument();
    });

    it("next button links to first lesson from overview", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet");

      render(<DropletFooter droplet={mockDroplet as any} />);

      const nextButton = screen.getByText("Next").closest("button");
      expect(nextButton).toBeInTheDocument();
    });
  });

  describe("First Lesson Navigation", () => {
    it("shows Previous button from first lesson", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText("Previous")).toBeInTheDocument();
    });

    it("shows Next button from first lesson", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText("Next")).toBeInTheDocument();
    });
  });

  describe("Middle Lesson Navigation", () => {
    it("shows navigation for middle lesson", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-2");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText("Previous")).toBeInTheDocument();
      expect(screen.getByText("Next")).toBeInTheDocument();
    });
  });

  describe("Next button label", () => {
    const longName = "A very long lesson name that would overflow the button";

    it.each([
      ["lesson-1", "Next: Lesson 2"],
      ["lesson-2", "Next: Lesson 3"],
    ])("names the next lesson from %s", (slug, label) => {
      (usePathname as jest.Mock).mockReturnValue(`/d/test-droplet/${slug}`);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    });

    it("names the first lesson from the overview", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(
        screen.getByRole("button", { name: "Next: Lesson 1" }),
      ).toBeInTheDocument();
    });

    it("says it finishes into the recap on the last lesson", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(
        screen.getByRole("button", { name: "Finish droplet" }),
      ).toBeInTheDocument();
      expect(screen.queryByText("Next")).not.toBeInTheDocument();
    });

    it("truncates a long name visually and keeps it in the title", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const droplet = {
        ...mockDroplet,
        lessons: [
          mockDroplet.lessons[0],
          { id: 2, slug: "l2", name: longName },
        ],
      };

      render(<DropletFooter droplet={droplet as any} />);

      const button = screen.getByRole("button", { name: `Next: ${longName}` });
      expect(button).toHaveAttribute("title", `Next: ${longName}`);
      expect(screen.getByText(`: ${longName}`)).toHaveClass("truncate");
    });
  });

  describe("Last Lesson Navigation", () => {
    it("goes to the recap from the last lesson", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText("Finish droplet")).toBeInTheDocument();
    });

    it("shows Previous button from last lesson", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText("Previous")).toBeInTheDocument();
    });
  });

  describe("Quiz Validation - No Quizzes", () => {
    it("allows proceeding when no quiz questions exist", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      render(<DropletFooter droplet={mockDroplet as any} />);

      // Should show unlocked next button
      const nextButton = screen.getByText("Next").closest("button");
      expect(nextButton).toBeInTheDocument();
      expect(
        screen.queryByText(/Answer all quiz questions/),
      ).not.toBeInTheDocument();
    });
  });

  describe("Next navigation", () => {
    it("navigates to the next lesson without waiting for the progress save", async () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      // Never resolves: navigation must not depend on the save finishing.
      (updateViewedLessons as jest.Mock).mockReturnValue(new Promise(() => {}));

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={1}
        />,
      );

      fireEvent.click(screen.getByText("Next").closest("button")!);

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith("/d/test-droplet/lesson-2"),
      );
      expect(updateViewedLessons).toHaveBeenCalledWith("42", 1, [1, 2, 3]);
    });

    it("waits for the save before opening the recap from the last lesson", async () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");
      let resolveSave: (value: unknown) => void = () => {};
      (updateViewedLessons as jest.Mock).mockReturnValue(
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
      );

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={3}
        />,
      );

      fireEvent.click(screen.getByText("Finish droplet").closest("button")!);
      await waitFor(() => expect(updateViewedLessons).toHaveBeenCalled());
      expect(mockPush).not.toHaveBeenCalled();
      // Same pending feedback as "Mark as complete"
      expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();

      resolveSave({ success: true, alreadyViewed: false });
      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith("/d/test-droplet/recap"),
      );
      expect(refreshStreakAfterLesson).toHaveBeenCalledWith({ announce: true });
    });

    it("re-enables the Finish button and stays put when the recap save throws", async () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");
      jest.spyOn(console, "error").mockImplementation(() => {});
      // Anything unexpected in the save (it handles a failed request itself)
      useViewedLessonsStore.setState({
        markViewed: () => {
          throw new Error("boom");
        },
      });

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={3}
        />,
      );
      fireEvent.click(screen.getByText("Finish droplet").closest("button")!);

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Failed to save lesson progress",
        ),
      );
      expect(mockPush).not.toHaveBeenCalled();
      // The user can try again
      expect(screen.getByRole("button", { name: /finish/i })).toBeEnabled();
    });

    it("stays on the last lesson when the recap save fails", async () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");
      (updateViewedLessons as jest.Mock).mockResolvedValue({ success: false });
      jest.spyOn(console, "error").mockImplementation(() => {});

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={3}
        />,
      );
      fireEvent.click(screen.getByText("Finish droplet").closest("button")!);

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Failed to save lesson progress",
        ),
      );
      // One toast, and no recap showing the droplet as incomplete
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: /finish/i })).toBeEnabled();
    });

    const clickNextFromLesson1 = (props: Record<string, unknown> = {}) => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={1}
          {...props}
        />,
      );
      fireEvent.click(screen.getByText("Next").closest("button")!);
    };

    it("marks the lesson viewed for the sidebar before the save finishes", async () => {
      (updateViewedLessons as jest.Mock).mockReturnValue(new Promise(() => {}));

      clickNextFromLesson1();

      await waitFor(() => expect(mockPush).toHaveBeenCalled());
      expect(useViewedLessonsStore.getState().pendingViewed).toEqual({
        "42": [1],
      });
    });

    it("refreshes once the background save has stored a new view", async () => {
      (updateViewedLessons as jest.Mock).mockResolvedValue({
        success: true,
        alreadyViewed: false,
      });

      clickNextFromLesson1();

      await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
      // The next lesson's banner is off screen: the streak gets a toast
      expect(refreshStreakAfterLesson).toHaveBeenCalledWith({ announce: true });
    });

    it("doesn't refresh when the server already had the view", async () => {
      (updateViewedLessons as jest.Mock).mockResolvedValue({
        success: true,
        alreadyViewed: true,
      });

      clickNextFromLesson1();

      await waitFor(() => expect(updateViewedLessons).toHaveBeenCalled());
      await waitFor(() => expect(mockPush).toHaveBeenCalled());
      expect(mockRefresh).not.toHaveBeenCalled();
      expect(refreshStreakAfterLesson).not.toHaveBeenCalled();
    });

    it("skips the save for a lesson already recorded as viewed", async () => {
      clickNextFromLesson1({ completedLessonIds: [1] });

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith("/d/test-droplet/lesson-2"),
      );
      expect(updateViewedLessons).not.toHaveBeenCalled();
    });

    it("still saves a lesson that was only pending under another enrollment", async () => {
      useViewedLessonsStore.getState().markViewed("1", 1);

      clickNextFromLesson1();

      await waitFor(() =>
        expect(updateViewedLessons).toHaveBeenCalledWith("42", 1, [1, 2, 3]),
      );
    });

    it("skips the save for a lesson pending under this enrollment", async () => {
      useViewedLessonsStore.getState().markViewed("42", 1);

      clickNextFromLesson1();

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith("/d/test-droplet/lesson-2"),
      );
      expect(updateViewedLessons).not.toHaveBeenCalled();
    });

    it("undoes the optimistic view and tells the user when the save fails", async () => {
      (updateViewedLessons as jest.Mock).mockResolvedValue({
        success: false,
        error: "Failed to update viewed lessons",
      });

      clickNextFromLesson1();

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Failed to save progress for Lesson 1",
        ),
      );
      expect(useViewedLessonsStore.getState().pendingViewed["42"]).toEqual([]);
      expect(mockRefresh).not.toHaveBeenCalled();
    });
  });

  describe("Quiz Validation - With Quizzes", () => {
    const addCheckIn = () => {
      const section = document.createElement("section");
      section.setAttribute("data-check-in", "");
      document.body.appendChild(section);
      return section;
    };
    const addPair = (parent: HTMLElement, text: string) => {
      const q = document.createElement("div");
      q.setAttribute("role", "question");
      const r = document.createElement("div");
      r.setAttribute("role", "status");
      r.textContent = text;
      parent.append(q, r);
      return r;
    };

    it("blocks proceeding when quiz questions are unanswered", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();

      // Add quiz questions to DOM
      const question = document.createElement("div");
      question.setAttribute("role", "question");
      checkIn.appendChild(question);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText(/Answer the check-in/)).toBeInTheDocument();
    });

    it("allows proceeding when all questions answered correctly", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();

      // Add matched quiz questions and status
      const question = document.createElement("div");
      question.setAttribute("role", "question");
      const status = document.createElement("div");
      status.setAttribute("role", "status");
      status.textContent = "Right!";

      checkIn.appendChild(question);
      checkIn.appendChild(status);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.queryByText(/Answer the check-in/)).not.toBeInTheDocument();
      expect(screen.getByText("Next")).toBeInTheDocument();
    });

    it("blocks when not all questions answered correctly", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();

      const question1 = document.createElement("div");
      question1.setAttribute("role", "question");
      const question2 = document.createElement("div");
      question2.setAttribute("role", "question");

      const status1 = document.createElement("div");
      status1.setAttribute("role", "status");
      status1.textContent = "Right!";

      const status2 = document.createElement("div");
      status2.setAttribute("role", "status");
      status2.textContent = "Wrong!";

      checkIn.appendChild(question1);
      checkIn.appendChild(question2);
      checkIn.appendChild(status1);
      checkIn.appendChild(status2);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText(/Answer the check-in/)).toBeInTheDocument();
    });

    it("blocks when question count doesn't match status count", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();

      const question1 = document.createElement("div");
      question1.setAttribute("role", "question");
      const question2 = document.createElement("div");
      question2.setAttribute("role", "question");

      const status = document.createElement("div");
      status.setAttribute("role", "status");
      status.textContent = "Right!";

      checkIn.appendChild(question1);
      checkIn.appendChild(question2);
      checkIn.appendChild(status);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText(/Answer the check-in/)).toBeInTheDocument();
    });

    it("checks for 'right' case-insensitively", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();

      const question = document.createElement("div");
      question.setAttribute("role", "question");
      const status = document.createElement("div");
      status.setAttribute("role", "status");
      status.textContent = "RIGHT!"; // Uppercase

      checkIn.appendChild(question);
      checkIn.appendChild(status);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.queryByText(/Answer the check-in/)).not.toBeInTheDocument();
    });

    it("unlocks with answered check-ins despite an unrelated status region", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();
      addPair(checkIn, "That's Right!");
      addPair(checkIn, "That's Right!");
      const banner = document.createElement("div");
      banner.setAttribute("role", "status");
      document.body.appendChild(banner);

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.queryByText(/Answer the check-in/)).not.toBeInTheDocument();
    });

    it("stays locked while one check-in says Not Quite", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();
      addPair(checkIn, "That's Right!");
      addPair(checkIn, "Not Quite");

      render(<DropletFooter droplet={mockDroplet as any} />);

      expect(screen.getByText(/Answer the check-in/)).toBeInTheDocument();
    });

    it("stays unlocked when a result badge is removed afterwards", async () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const checkIn = addCheckIn();
      const badge = addPair(checkIn, "That's Right!");

      render(<DropletFooter droplet={mockDroplet as any} />);
      expect(screen.queryByText(/Answer the check-in/)).not.toBeInTheDocument();

      badge.remove();
      checkIn.setAttribute("class", "changed");

      await waitFor(() => expect(checkIn).toHaveClass("changed"));
      expect(screen.queryByText(/Answer the check-in/)).not.toBeInTheDocument();
    });
  });

  describe("MutationObserver", () => {
    it("sets up mutation observer", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      render(<DropletFooter droplet={mockDroplet as any} />);

      // Observer is set up (we can't easily test it directly)
      expect(screen.getByText("Next")).toBeInTheDocument();
    });

    it("disconnects observer on unmount", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      const { unmount } = render(
        <DropletFooter droplet={mockDroplet as any} />,
      );

      unmount();

      // Observer should be disconnected (verified by no errors)
    });
  });

  describe("Single Lesson Droplet", () => {
    it("handles droplet with single lesson", () => {
      const singleLessonDroplet = {
        slug: "test",
        lessons: [{ id: 1, slug: "only-lesson", name: "Only Lesson" }],
      };

      (usePathname as jest.Mock).mockReturnValue("/d/test/only-lesson");

      render(<DropletFooter droplet={singleLessonDroplet as any} />);

      expect(screen.getByText("Previous")).toBeInTheDocument();
      expect(screen.getByText("Finish droplet")).toBeInTheDocument();
    });
  });

  describe("Icons", () => {
    it("renders arrow icons", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      const { container } = render(
        <DropletFooter droplet={mockDroplet as any} />,
      );

      expect(container.querySelector("svg")).toBeInTheDocument();
    });
  });

  describe("One Next button", () => {
    it("has no separate Mark as complete button", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={1}
        />,
      );

      expect(screen.queryByText(/Mark as complete/)).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /^Next/ })).toHaveLength(1);
    });

    it.each([
      ["lesson-1", 1, "/d/test-droplet/lesson-2", "Next: Lesson 2"],
      ["lesson-2", 2, "/d/test-droplet/lesson-3", "Next: Lesson 3"],
    ])(
      "from %s one click records the lesson and moves on",
      async (slug, id, target, name) => {
        (usePathname as jest.Mock).mockReturnValue(`/d/test-droplet/${slug}`);
        (updateViewedLessons as jest.Mock).mockResolvedValue({
          success: true,
          alreadyViewed: false,
        });

        render(
          <DropletFooter
            droplet={mockDroplet as any}
            enrollmentId="42"
            currentLessonId={id}
          />,
        );
        fireEvent.click(screen.getByRole("button", { name }));

        await waitFor(() => expect(mockPush).toHaveBeenCalledWith(target));
        expect(updateViewedLessons).toHaveBeenCalledWith("42", id, [1, 2, 3]);
      },
    );
  });

  describe("Finish droplet", () => {
    it("completes the droplet through the same save and opens the recap", async () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-3");
      (updateViewedLessons as jest.Mock).mockResolvedValue({
        success: true,
        alreadyViewed: false,
      });

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={3}
          completedLessonIds={[1, 2]}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Finish droplet" }));

      await waitFor(() =>
        expect(mockPush).toHaveBeenCalledWith("/d/test-droplet/recap"),
      );
      expect(updateViewedLessons).toHaveBeenCalledWith("42", 3, [1, 2, 3]);
    });
  });

  describe("Gated Next", () => {
    const addCheckIn = (answered: boolean) => {
      document.body.innerHTML = `
        <section data-check-in tabindex="-1" aria-label="Check-in">
          <div role="question"></div>
          ${answered ? '<div role="status">Not Quite</div>' : ""}
        </section>`;
      const section = document.querySelector<HTMLElement>("[data-check-in]")!;
      section.scrollIntoView = jest.fn();
      return section;
    };

    beforeEach(() => {
      window.matchMedia = jest
        .fn()
        .mockReturnValue({ matches: false }) as unknown as typeof matchMedia;
    });

    it("reads Answer the check-in and doesn't navigate or save", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      addCheckIn(false);

      render(
        <DropletFooter
          droplet={mockDroplet as any}
          enrollmentId="42"
          currentLessonId={1}
        />,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Answer the check-in ↓" }),
      );

      expect(mockPush).not.toHaveBeenCalled();
      expect(updateViewedLessons).not.toHaveBeenCalled();
      expect(screen.queryByText(/^Next/)).not.toBeInTheDocument();
    });

    it("scrolls to the check-in and focuses it", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      const section = addCheckIn(false);

      render(<DropletFooter droplet={mockDroplet as any} />);
      fireEvent.click(screen.getByText("Answer the check-in ↓"));

      expect(section.scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
      expect(section).toHaveFocus();
    });

    it("goes to the first check-in that still needs an answer", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      document.body.innerHTML = `
        <section data-check-in tabindex="-1" id="done"><div role="question"></div><div role="status">That's Right!</div></section>
        <section data-check-in tabindex="-1" id="open"><div role="question"></div></section>`;
      document
        .querySelectorAll<HTMLElement>("[data-check-in]")
        .forEach((el) => (el.scrollIntoView = jest.fn()));

      render(<DropletFooter droplet={mockDroplet as any} />);
      fireEvent.click(screen.getByText("Answer the check-in ↓"));

      expect(document.getElementById("open")).toHaveFocus();
    });

    it("uses instant scrolling when the user prefers reduced motion", () => {
      (usePathname as jest.Mock).mockReturnValue("/d/test-droplet/lesson-1");
      window.matchMedia = jest
        .fn()
        .mockReturnValue({ matches: true }) as unknown as typeof matchMedia;
      const section = addCheckIn(false);

      render(<DropletFooter droplet={mockDroplet as any} />);
      fireEvent.click(screen.getByText("Answer the check-in ↓"));

      expect(section.scrollIntoView).toHaveBeenCalledWith({
        behavior: "auto",
        block: "center",
      });
    });
  });

  describe("Edge Cases", () => {
    it("handles lessons with very long names", () => {
      const longNameDroplet = {
        slug: "test",
        lessons: [{ id: 1, slug: "lesson", name: "A".repeat(100) }],
      };

      (usePathname as jest.Mock).mockReturnValue("/d/test");

      render(<DropletFooter droplet={longNameDroplet as any} />);

      expect(screen.getByText("Next")).toBeInTheDocument();
    });

    it("handles droplet with special characters in lesson names", () => {
      const specialDroplet = {
        slug: "test",
        lessons: [{ id: 1, slug: "lesson-1", name: "Lesson & <Special>" }],
      };

      (usePathname as jest.Mock).mockReturnValue("/d/test");

      render(<DropletFooter droplet={specialDroplet as any} />);

      expect(screen.getByText("Next")).toBeInTheDocument();
    });
  });
});
