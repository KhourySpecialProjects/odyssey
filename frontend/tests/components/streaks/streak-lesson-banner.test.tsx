import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { toast } from "sonner";
import {
  refreshStreakAfterLesson,
  StreakLessonBanner,
} from "@/components/streaks/streak-lesson-banner";
import { getMyStreak } from "@/lib/requests/streaks";
import { addDays } from "@/lib/streaks";
import { useStreakStore } from "@/stores/streak-store";
import { makeStreak, STREAK_TODAY } from "@/testing/mocks/streakMock";

jest.mock("sonner", () => ({
  toast: { custom: jest.fn(), dismiss: jest.fn() },
}));
jest.mock("@/lib/requests/streaks", () => ({ getMyStreak: jest.fn() }));

const mockedGetMyStreak = jest.mocked(getMyStreak);
const setStreak = (streak: ReturnType<typeof makeStreak>) =>
  act(() => useStreakStore.setState({ streak }));

const mockReducedMotion = (reduce: boolean) => {
  window.matchMedia = jest.fn().mockReturnValue({
    matches: reduce,
  }) as unknown as typeof window.matchMedia;
};

afterEach(() => {
  // @ts-expect-error jsdom has no matchMedia
  delete window.matchMedia;
});

beforeEach(() => {
  jest.clearAllMocks();
  useStreakStore.setState({ streak: null });
  localStorage.clear();
});

describe("StreakLessonBanner", () => {
  it("shows nothing until the header has the streak", () => {
    const { container } = render(
      <StreakLessonBanner lessonCompleted={false} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    [
      false,
      "Finish this lesson to keep your streak",
      "Day 24 unlocks Spilling Sack.",
    ],
    [
      true,
      "Finish a new lesson to keep your streak",
      "Day 24 unlocks Spilling Sack.",
    ],
  ])(
    "before today is lit (lesson done %s) says what finishing one unlocks",
    (lessonCompleted, title, detail) => {
      render(<StreakLessonBanner lessonCompleted={lessonCompleted} />);
      setStreak(makeStreak({ current: 23 }));

      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.getByText(detail)).toBeInTheDocument();
    },
  );

  it("before today is lit shows the greyed treasure, then the next one", () => {
    const { container } = render(<StreakLessonBanner lessonCompleted />);
    setStreak(makeStreak({ current: 23 }));

    const images = container.querySelectorAll("img");
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveClass("grayscale");
    expect(images[1]).not.toHaveClass("grayscale");
  });

  it.each([
    [24, "Day 24 · You earned the Spilling Sack!", "2 days to the Two Sacks"],
    [7, "Day 7 · A whole week!", "2 of 3 days to the Big Pile"],
    [100, "Day 100 · The final treasure is yours!", null],
  ])(
    "once day %i is lit shows its full-colour treasure, the day and %p, with the next treasure",
    (current, title, progress) => {
      mockReducedMotion(true);
      const { container } = render(<StreakLessonBanner lessonCompleted />);
      setStreak(makeStreak({ current: current - 1 }));
      setStreak(makeStreak({ current, litToday: true }));

      // The treasure, then the next one beside the bar
      const images = container.querySelectorAll("img");
      expect(images).toHaveLength(progress ? 2 : 1);
      images.forEach((image) => expect(image).not.toHaveClass("grayscale"));
      expect(screen.getByText(String(current))).toBeInTheDocument();
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.queryByText(/days to the/)?.textContent ?? null).toBe(
        progress,
      );
    },
  );

  it.each([
    ["lights here", true, false, 6, "5", true],
    ["was already lit when the lesson opened", false, false, 6, "6", false],
    ["lights here with reduced motion", true, true, 6, "6", false],
    ["lights day 1 here, with no day 0", true, false, 1, "1", true],
  ])(
    "when the streak %s, the count starts right and animates only then",
    (_, lightsHere, reduce, current, first, animated) => {
      jest.useFakeTimers();
      mockReducedMotion(reduce);
      const { container } = render(<StreakLessonBanner lessonCompleted />);
      if (lightsHere) setStreak(makeStreak({ current: current - 1 }));
      setStreak(makeStreak({ current, litToday: true }));

      expect(screen.getByText(first)).toBeInTheDocument();
      expect(!!container.querySelector(".animate-in")).toBe(animated);
      expect(!!container.querySelector(".animate-glow-bloom")).toBe(animated);
      act(() => {
        jest.advanceTimersByTime(500);
      });
      expect(screen.getByText(String(current))).toBeInTheDocument();
      jest.useRealTimers();
    },
  );

  it("keeps one status region as the streak lights, so it's read out", () => {
    const { container } = render(<StreakLessonBanner lessonCompleted />);
    setStreak(makeStreak({ current: 2 }));
    const region = container.querySelector("[aria-live]");

    setStreak(makeStreak({ current: 3, litToday: true }));

    expect(container.querySelector("[aria-live]")).toBe(region);
    expect(region).not.toHaveAttribute("role", "status");
    expect(region).toHaveTextContent("Day 3 · You earned the Three Coins!");
  });

  it("closes each card with its ×, and a closed one still celebrates when today lights", () => {
    render(<StreakLessonBanner lessonCompleted={false} />);
    setStreak(makeStreak({ current: 2 }));

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Finish this lesson/)).not.toBeInTheDocument();

    setStreak(makeStreak({ current: 3, litToday: true }));
    expect(
      screen.getByText("Day 3 · You earned the Three Coins!"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Three Coins/)).not.toBeInTheDocument();
  });

  it.each([
    ["before today is lit", false, /Finish this lesson/],
    ["once today is lit", true, /Three Coins/],
  ])(
    "a card closed %s stays closed on the next lesson, until the learner's next day",
    (_, litToday, text) => {
      const streak = makeStreak({ current: litToday ? 3 : 2, litToday });
      const lesson = render(<StreakLessonBanner lessonCompleted={false} />);
      setStreak(streak);
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      lesson.unmount();

      render(<StreakLessonBanner lessonCompleted={false} />);
      expect(screen.queryByText(text)).not.toBeInTheDocument();

      setStreak({ ...streak, today: addDays(STREAK_TODAY, 1) });
      expect(screen.getByText(text)).toBeInTheDocument();
    },
  );

  it("shows the card when the saved closes can't be read", () => {
    localStorage.setItem("streak-banner-closed", "not json");
    render(<StreakLessonBanner lessonCompleted={false} />);
    setStreak(makeStreak({ current: 2 }));

    expect(screen.getByText(/Finish this lesson/)).toBeInTheDocument();
  });

  it("still closes the card on this lesson when storage is blocked", () => {
    const setItem = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    render(<StreakLessonBanner lessonCompleted={false} />);
    setStreak(makeStreak({ current: 2 }));

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByText(/Finish this lesson/)).not.toBeInTheDocument();
    setItem.mockRestore();
  });
});

describe("refreshStreakAfterLesson", () => {
  const lit = makeStreak({ current: 24, litToday: true });

  it("does nothing once today is already lit", async () => {
    useStreakStore.setState({ streak: lit });

    await refreshStreakAfterLesson({ announce: true });

    expect(mockedGetMyStreak).not.toHaveBeenCalled();
  });

  it.each([
    [true, 1],
    [false, 0],
  ])(
    "lights the streak, popping up the card when announce is %s",
    async (announce, popups) => {
      useStreakStore.setState({ streak: makeStreak({ current: 23 }) });
      mockedGetMyStreak.mockResolvedValue({ ok: true, error: null, data: lit });

      await refreshStreakAfterLesson({ announce });

      expect(useStreakStore.getState().streak).toBe(lit);
      expect(toast.custom).toHaveBeenCalledTimes(popups);
    },
  );

  it("pops up the lit card, glowing, and its close button dismisses it", async () => {
    mockReducedMotion(true);
    useStreakStore.setState({ streak: makeStreak({ current: 23 }) });
    mockedGetMyStreak.mockResolvedValue({ ok: true, error: null, data: lit });

    await refreshStreakAfterLesson({ announce: true });
    const card = jest.mocked(toast.custom).mock.calls[0][0] as (
      id: string,
    ) => ReactElement;
    const { container } = render(card("t1"));

    expect(
      screen.getByText("Day 24 · You earned the Spilling Sack!"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Come back tomorrow for day 25."),
    ).toBeInTheDocument();
    expect(container.querySelector(".blur-xl")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(toast.dismiss).toHaveBeenCalledWith("t1");
  });

  it.each([
    ["a refused read", async () => ({ ok: false, error: "x", data: null })],
    [
      "a rejected call",
      async () => {
        throw new Error("network");
      },
    ],
  ])("keeps the streak it had after %s", async (_, read) => {
    const before = makeStreak({ current: 23 });
    useStreakStore.setState({ streak: before });
    mockedGetMyStreak.mockImplementation(read as never);

    await refreshStreakAfterLesson({ announce: true });

    expect(useStreakStore.getState().streak).toBe(before);
    expect(toast.custom).not.toHaveBeenCalled();
  });
});
